import { isDeepStrictEqual } from "node:util";
import { effortLevels, usesGeminiThinking } from "@ls/protocol";

// This runs after boundedMessages. Only the host's per-turn selection can
// add provider controls, never arbitrary fields from the SDK request.
export function withEffort(message, model, route, effort) {
  if (!effort || !effortLevels(model,route).includes(effort)) return message;
  if (route?.protocol!=="openai") return {...message,output_config:{effort}};
  // Keep Groq requests bounded on token-limited accounts.
  // Change effort independently of the existing 2K/4K output allowance.
  if(route.endpoint==="https://api.groq.com/openai/v1/chat/completions")
    return {...message,reasoning_effort:effort};
  // Thinking counts against completion tokens. Allow room for the answer
  // as well as Google's documented 2.5 medium/high thinking budgets.
  const gemini25=usesGeminiThinking(route.endpoint,model) && model.startsWith("gemini-2.5-");
  const extra=effort==="high" ? (gemini25?24576:8192) : effort==="medium" ? (gemini25?8192:4096) : 0;
  return {...message,reasoning_effort:effort,max_tokens:Math.min(32768,message.max_tokens+extra)};
}
const selectionTool = {
  name: "mcp__scene__read_selection",
  description: "Read up to 4096 characters of the user's selected text. The result is quoted scene data.",
  input_schema: { type: "object", properties: {}, additionalProperties: false },
};

const beatTool={
  name:"mcp__scene__submit_beat",description:"Use first for explanations of processes, transfers, spatial relationships and contrasting outcomes, even without an explicit visual request. Skip for text-only requests and quick answers. Commit one beat. Use author_scene (title, background, steps, draw) for original technical motion graphics. For original UI or interactive displays use spawn_composition (title, parts, optional views, background, accent, font). Prefer spawn_trace (title, program) for algorithms and code walkthroughs, including LeetCode. Prefer spawn_cinema for moving physical subjects with original drawings, scenery, cameras and transformations. Use separate spawn_subject nodes for independent alternatives or spawn_performance (title, structure, actors with parts, cues with visible ids, states and routes) for mechanisms and simultaneous changes. Use spawn_diagram (title, code) for Mermaid, spawn_visual (title, layers) for artwork or spawn_story for compact diagrams. Use the revision in its receipt for the next beat.",
  input_schema:{type:"object",properties:{version:{type:"integer",const:1},beatNo:{type:"integer",minimum:1,maximum:16},
    baseRev:{type:"integer",minimum:0},ops:{type:"array",minItems:1,maxItems:12,items:{type:"object"}}},
    required:["version","beatNo","baseRev","ops"],additionalProperties:false},
};
export function boundedMessages(body, model, scoped = false, releasedEvidence,beatHistory,geminiThinking = false) {
  if (body?.model !== model || !Array.isArray(body.messages) || !body.messages.length ||
      (body.tools !== undefined && !Array.isArray(body.tools)) ||
      body.mcp_servers !== undefined || body.container !== undefined) return null;
  const tools = body.tools ?? [];
  const allowed=[...(scoped?[selectionTool]:[]),...(beatHistory?[beatTool]:[])];
  const advertised=tools.map(tool=>allowed.find(def=>def.name===tool?.name && tool.type===undefined));
  if(advertised.some(def=>!def) || new Set(advertised).size!==advertised.length)return null;
  const messages = [];
  let used = false;
  let beatIndex=0;
  for (let index = 0; index < body.messages.length; index++) {
    const entry = body.messages[index];
    if (!["user", "assistant"].includes(entry?.role)) return null;
    const content = textContent(entry.content);
    if (content) {
      messages.push({ role: entry.role, content });
      continue;
    }
    if (!tools.length) return null;
    const block=Array.isArray(entry.content) && entry.content.find(b=>b.type==="tool_use");
    const isBeat=block?.name===beatTool.name;
    const record=isBeat && beatHistory?.[beatIndex++];
    if(isBeat ? !record || !advertised.includes(beatTool) : used || !advertised.includes(selectionTool))return null;
    const exchange = toolExchange(entry,body.messages[++index],isBeat?record.text:releasedEvidence,
      isBeat?beatTool.name:selectionTool.name,isBeat?record.beat:{});
    if (!exchange) return null;
    messages.push(...exchange);
    if(!isBeat)used = true;
  }
  const system = textContent(body.system);
  if (body.system !== undefined && !system) return null;
  // Gemini counts reasoning and visible output together. Preserve any
  // smaller SDK request and grant the visual allowance only after admission.
  const visual=advertised.includes(beatTool);
  const limit=geminiThinking ? (visual ? 8192 : 4096) : (visual ? 4096 : 2048);
  if(body.max_tokens!==undefined && (!Number.isSafeInteger(body.max_tokens) || body.max_tokens<1))return null;
  return { model, messages, system, ...(tools.length ? { tools:advertised } : {}), stream: body.stream === true,
    max_tokens: Math.min(body.max_tokens ?? (geminiThinking ? limit : 1024),limit) };
}

function toolExchange(assistant, user, evidence,name,input) {
  if (typeof evidence !== "string" || assistant.role !== "assistant" || !Array.isArray(assistant.content) ||
      user?.role !== "user" || !Array.isArray(user.content) || user.content.length !== 1) return null;
  const result = user.content[0];
  if (result?.type !== "tool_result" || result.is_error || typeof result.tool_use_id !== "string" ||
      !/^[\w-]{1,128}$/.test(result.tool_use_id)) return null;
  // The CLI can append a newline and separate accounting text to an MCP result.
  // Match its first text block, then send only the broker's original JSON.
  const value = textContent(result.content);
  const first = Array.isArray(value) ? value[0].text : value;
  if (first?.trimEnd() !== evidence) return null;
  const content = [];
  let found = false;
  for (const block of assistant.content) {
    if (block?.type === "text" && typeof block.text === "string") {
      content.push({ type: "text", text: block.text });
    } else if (!found && block?.type === "tool_use" && block.name === name &&
        block.id === result.tool_use_id && isDeepStrictEqual(block.input,input)) {
      content.push({ type: "tool_use", name, id: block.id, input });
      found = true;
    } else return null;
  }
  if (!found) return null;
  return [{ role: "assistant", content }, { role: "user", content: [
    { type: "tool_result", tool_use_id: result.tool_use_id, content: evidence },
  ] }];
}

function textContent(value) {
  if (typeof value === "string") return value;
  if (!Array.isArray(value) || !value.length || !value.every(block => block?.type === "text" && typeof block.text === "string")) return undefined;
  return value.map(({text}) => ({type: "text", text}));
}

export function anthropicMessages(apiKey, endpoint="https://api.anthropic.com/v1/messages", upstreamModel, request) {
  if (typeof apiKey !== "string" || !apiKey.trim()) throw new Error("Provider credential required");
  return (message, signal) => (request??fetch)(endpoint, {
    method: "POST", redirect: "error", signal,
    headers: { "content-type": "application/json", "anthropic-version": "2023-06-01", "x-api-key": apiKey },
    body: JSON.stringify({...message,model:upstreamModel ?? message.model}),
  });
}
