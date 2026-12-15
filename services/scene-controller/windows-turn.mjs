import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { debuglog } from "node:util";
import {cinemaIssue} from "@ls/catalog";
import { boundedMessages } from "./provider-gateway.mjs";
const trace = debuglog("dyui-turn");

// Scope retries to this admitted turn. A claimed ordinal change must not
// refresh the allowance. Only a successful host receipt starts a new beat.
export function limitBeatRepairs(submit) {
  let failures=0;
  const stop="Visual repair limit reached. Explain the limitation in text and finish without further tool calls.";
  return async beat=>{
    if(failures>=3) return {error:stop};
    let receipt=await submit(beat);
    if(receipt.error && Array.isArray(beat?.ops)){
      for(const op of beat.ops){
        if(op?.content?.type!=="spawn_cinema")continue;
        const {type,...props}=op.content;
        const issue=cinemaIssue(props);
        if(issue){
          receipt={...receipt,error:receipt.error+" "+issue+" Keep all essential subjects and resubmit the complete scene."};
          break;
        }
      }
    }
    if(receipt.error===undefined) failures=0;
    else if(++failures===3) return {...receipt,error:receipt.error+" "+stop};
    return receipt;
  };
}

// One native bridge per turn. The caller owns admission, model selection and
// the provider credential. The Windows child receives a private environment.
export async function runWindowsTurn({ executable, resources, handoff, utterance, evidence, createNote = false, submitBeat, completeBeat, model, send, signal, geminiThinking = false }) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(180_000)]);
  deadline.throwIfAborted();
  const scoped = evidence != null;
  if (scoped && (!handoff.scope || handoff.scope.revision !== handoff.revision ||
      typeof evidence.text !== "string" || [...evidence.text].length > 4096 ||
      typeof evidence.truncated !== "boolean" ||
      [...evidence.text].slice(0, 160).join("") !== handoff.scope.excerpt)) {
    throw new Error("Invalid selection evidence");
  }
  let releasedEvidence;
  const beatHistory=submitBeat?[]:undefined;
  const admitBeat=submitBeat && limitBeatRepairs(submitBeat);
  const bridge = spawn(executable, ["--agent-bridge", resources], {
    windowsHide: true, stdio: ["pipe", "pipe", "ignore"], env: { SystemRoot: process.env.SystemRoot,
      TEMP: process.env.TEMP, TMP: process.env.TMP, LOCALAPPDATA: process.env.LOCALAPPDATA,
      APPDATA: process.env.APPDATA, USERPROFILE: process.env.USERPROFILE },
  });
  const exited = once(bridge, "close");
  // Handle spawn and early pipe failure even while awaiting the first record.
  exited.catch(() => {});
  bridge.stdin.on("error", () => {});
  const replies = createInterface({ input: bridge.stdout, crlfDelay: Infinity });
  function write(frame) {
    deadline.throwIfAborted();
    if (!bridge.stdin.writable) throw new Error("Agent bridge closed");
    bridge.stdin.write(JSON.stringify(frame) + "\n");
  }
  const sdkInput = frame => write({ kind: "sdkInput", text: JSON.stringify(frame) + "\n" });
  let fallback;
  const stop = () => {
    // Arm the watchdog even when stdout is silent and the read loop is pending.
    fallback ??= setTimeout(() => bridge.kill(), 15_000);
    if (!bridge.stdin.writableEnded) bridge.stdin.end();
  };
  deadline.addEventListener("abort", stop, { once: true });
  let requests = 0;
  let spawned = false;
  let ready = false;
  try {
    for await (const line of replies) {
      deadline.throwIfAborted();
      const record = JSON.parse(line);
      if (record.error) throw new Error("Invalid worker frame");
      if (record.peer === "cli") {
        trace("CLI output received");
        sdkInput(record.exit === undefined ? { kind: "cliOutput", text: record.text } : { kind: "cliExit", code: record.exit });
        continue;
      }
      if (record.peer !== "sdk") throw new Error("Unknown agent peer");
      if (record.exit !== undefined) throw new Error("SDK worker exited with code " + record.exit);
      const event = JSON.parse(record.text);
      if (["ready", "spawn", "provider", "done", "failed", "cliInput", "cliEnd", "cliKill"].includes(event.kind)) trace("SDK %s", event.kind);
      if (event.kind === "ready" && !ready) {
        ready = true;
        sdkInput({ handoff, utterance, model, canReadSelection: scoped, createNote, sceneTurn:!!submitBeat });
      } else if (event.kind === "spawn" && ready && !spawned) {
        spawned = true;
        write(event);
      } else if (spawned && ["cliInput", "cliEnd", "cliKill"].includes(event.kind)) {
        write(event);
      } else if (spawned && event.kind === "readSelection" && scoped && requests > 0 && releasedEvidence === undefined &&
          event.turn === handoff.turn && event.revision === handoff.revision) {
        releasedEvidence = JSON.stringify({ text: evidence.text, truncated: evidence.truncated });
        sdkInput({ kind: "selection", text: releasedEvidence });
      } else if(spawned && event.kind==="submitBeat" && admitBeat && requests>0 &&
        event.turn===handoff.turn && beatHistory.length<18 && Buffer.byteLength(JSON.stringify(event.beat))<=32768){
        const receipt=await admitBeat(event.beat);
        deadline.throwIfAborted();
        const summary=completeBeat?.(event.beat,receipt);
        if(summary)return {turn:handoff.turn,revision:handoff.revision,text:summary};
        const text=JSON.stringify(receipt);
        beatHistory.push({beat:event.beat,text});
        sdkInput({kind:"beatReceipt",text});
      } else if (spawned && event.kind === "provider") {
        const message = boundedMessages(event.message, model, scoped, releasedEvidence,beatHistory,geminiThinking);
        if (!message || event.id !== ++requests || requests > (submitBeat?12:4) ||
            Buffer.byteLength(JSON.stringify(message)) > 256 * 1024) throw new Error("Unauthorized provider request");
        const response = await send(message, deadline);
        const chunks = [];
        let size = 0;
        if (!response.ok) await response.body?.cancel();
        else for await (const chunk of response.body) {
          size += chunk.length;
          if (size > 1024 * 1024) throw new Error("Provider response too large");
          chunks.push(chunk);
        }
        sdkInput({ kind: "response", id: event.id, status: response.status,
          bodyBase64: response.ok ? Buffer.concat(chunks).toString("base64") : "e30=" });
      } else if (event.kind === "done" && requests > 0 && event.answer?.turn === handoff.turn &&
          event.answer.revision === handoff.revision && typeof event.answer.text === "string" &&
          event.answer.text.length <= 8192 && event.answer.text.trim()) {
        return event.answer;
      } else throw new Error("Agent turn did not complete");
    }
    deadline.throwIfAborted();
    throw new Error("Agent bridge exited without a result");
  } finally {
    deadline.removeEventListener("abort", stop);
    stop();
    try { await exited; } finally { clearTimeout(fallback); replies.close(); }
  }
}
