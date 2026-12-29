import { createSdkMcpServer, query, tool, type Options } from "@anthropic-ai/claude-agent-sdk";
import { acknowledgeHandoff } from "./index.ts";
import { scenePrompt } from "./prompt.ts";
import {projectEvent,workOptions,workReport,type Activity,type Work} from "./work.ts";
import { z } from "zod";

/** Supplied by the trusted launcher. Scene input cannot select an executable,
 * network destination, model, working directory or credential. */
export interface TurnRuntime {
  cliPath: string;
  workspace: string;
  gatewayUrl: string;
  gatewayTicket: string;
  model: string;
  spawn: NonNullable<Options["spawnClaudeCodeProcess"]>;
  readSelection?: () => Promise<string>;
  createNote?: boolean;
  submitBeat?: (beat:unknown)=>Promise<string>;
  activity?: (event:Activity)=>void;
  work?: Work;
}

export async function runAgentTurn(runtime: TurnRuntime, handoff: unknown, utterance: string, signal: AbortSignal) {
  const admission = acknowledgeHandoff(handoff);
  const read = runtime.readSelection;
  if (read && admission.scopedNode === null) throw new Error("Missing selection");
  const submit=runtime.submitBeat;
  const server = (read || submit) && createSdkMcpServer({ name: "scene", tools: [
    ...(read ? [tool("read_selection", "Read the quoted text of the user's current selection.", {}, async () => ({
      content: [{ type: "text", text: await read() }],
    }), { annotations: { readOnlyHint: true } })] : []),
    ...(submit ? [tool("submit_beat","Commit one visual explanation beat and return the scene revision and object identities.",{
      version:z.literal(1),beatNo:z.number().int().min(1).max(16),baseRev:z.number().int().nonnegative(),
      ops:z.array(z.record(z.string(),z.json())).min(1).max(12),
    },async beat=>({content:[{type:"text",text:await submit(beat)}]}))] : []),
  ] });
  if (typeof utterance !== "string" || !utterance.trim() || utterance.length > 4096) {
    throw new Error("Invalid turn message");
  }
  const allowedTools = [...(read?["mcp__scene__read_selection"]:[]),...(submit?["mcp__scene__submit_beat"]:[])];
  const prompt = runtime.work ? utterance : JSON.stringify({ scene: { ...handoff as Record<string, unknown>, tools: allowedTools }, message: utterance });
  if (new TextEncoder().encode(prompt).length > 64 * 1024) throw new Error("Turn too large");
  signal.throwIfAborted();
  const abortController = new AbortController();
  const abort = () => abortController.abort(signal.reason);
  signal.addEventListener("abort", abort, { once: true });
  // Leave room for repairs within the coordinator's 180 s deadline.
  const timeout = setTimeout(() => abortController.abort(new Error("Agent turn timed out")), runtime.work?580_000:submit ? 165_000 : 90_000);
  let stream: ReturnType<typeof query> | undefined;
  // A background specialist can cause a later result without structured_output.
  // Retain only the current main agent's successful StructuredOutput payload.
  let report:unknown;
  try {
    stream = query({ prompt, options: {
      abortController, pathToClaudeCodeExecutable: runtime.cliPath, spawnClaudeCodeProcess: runtime.spawn,
      cwd: runtime.work?process.cwd():runtime.workspace, model: runtime.model,
      env: {
        ANTHROPIC_BASE_URL: runtime.gatewayUrl, ANTHROPIC_AUTH_TOKEN: runtime.gatewayTicket,
        CLAUDE_CONFIG_DIR: runtime.workspace, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
        CLAUDE_CODE_PROJECT_DIR_NAME:"dyui-work",
        DISABLE_AUTOUPDATER: "1",
      },
      systemPrompt: scenePrompt(!!submit, !!read, !!runtime.createNote),
      tools: [], allowedTools, permissionMode: "dontAsk", settingSources: [],
      mcpServers: server ? { scene: server } : {}, strictMcpConfig: true, plugins: [], skills: [], persistSession: false,
      maxTurns: submit ? 10 : server ? 2 : 1, promptSuggestions: false,
      includePartialMessages:!!runtime.activity,
      ...(runtime.work?workOptions(runtime.work,runtime.activity??(()=>{}),value=>{report=value;}):{}),
    } });
    let workAnswer:string|undefined;
    let usage:{input:number;output:number;cost:number;turns:number}|undefined;
    for await (const event of stream) {
      abortController.signal.throwIfAborted();
      if(runtime.activity)projectEvent(event,runtime.activity);
      if(runtime.work && event.type==="system" && String(event.subtype).includes("mirror"))throw new WorkFailure("mirror");
      if (event.type !== "result") continue;
      if(runtime.work && (event.subtype!=="success" || event.is_error)){
        throw new WorkFailure(event.subtype==="error_max_turns"?"turns":event.subtype==="error_max_budget_usd"?"budget":"failed");
      }
      if (event.subtype !== "success" || event.is_error) throw new Error("Agent turn failed");
      if(runtime.work){
        if(runtime.work.structured){
          if(event.structured_output!==undefined)report=event.structured_output;
        }else if(event.result.trim())workAnswer=event.result;
        const u=event.usage;
        usage={input:u.input_tokens+(u.cache_creation_input_tokens??0)+(u.cache_read_input_tokens??0),
          output:u.output_tokens,cost:event.total_cost_usd,turns:event.num_turns};
        continue;
      }
      if (!event.result.trim() || event.result.length > 8192) throw new Error("Invalid agent answer");
      return { turn: admission.turn, revision: admission.revision, text: event.result };
    }
    if(runtime.work?.structured && usage){
      const checked=workReport.safeParse(report);
      if(!checked.success)throw new WorkFailure("format");
      workAnswer=JSON.stringify(checked.data,null,2);
    }
    if(runtime.work && (!workAnswer || workAnswer.length>24000))throw new WorkFailure("format");
    if(workAnswer)return {turn:admission.turn,revision:admission.revision,text:workAnswer,usage};
    throw new Error("Agent exited before completing the turn");
  } catch (error) {
    abortController.signal.throwIfAborted();
    // SDK errors may include provider payloads. Surface a bounded application error.
    if(error instanceof WorkFailure)throw error;
    throw new Error("Agent turn failed");
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", abort);
    stream?.close();
  }
}

export class WorkFailure extends Error {}
