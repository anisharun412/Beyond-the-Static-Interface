const selectionTool = {
  name: "mcp__scene__read_selection",
  description: "Read up to 4096 characters of the user's selected text. The result is quoted scene data.",
  input_schema: { type: "object", properties: {}, additionalProperties: false },
};

export function boundedMessages(body, model, scoped = false, releasedEvidence) {
  if (body?.model !== model || !Array.isArray(body.messages) || !body.messages.length ||
      (body.tools !== undefined && !Array.isArray(body.tools)) ||
      body.mcp_servers !== undefined || body.container !== undefined) return null;
  const tools = body.tools ?? [];
  if (tools.length && (!scoped || tools.length !== 1 || tools[0]?.name !== selectionTool.name ||
      tools[0].type !== undefined)) return null;
  const messages = [];
  let used = false;
  for (let index = 0; index < body.messages.length; index++) {
    const entry = body.messages[index];
    if (!["user", "assistant"].includes(entry?.role)) return null;
    const content = textContent(entry.content);
    if (content) {
      messages.push({ role: entry.role, content });
      continue;
    }
    if (!tools.length || used) return null;
    const exchange = selectionExchange(entry, body.messages[++index], releasedEvidence);
    if (!exchange) return null;
    messages.push(...exchange);
    used = true;
  }
  const system = textContent(body.system);
  if (body.system !== undefined && !system) return null;
  return { model, messages, system, ...(tools.length ? { tools: [selectionTool] } : {}), stream: body.stream === true,
    max_tokens: Math.min(Number.isSafeInteger(body.max_tokens) ? body.max_tokens : 1024, 2048) };
}

function selectionExchange(assistant, user, evidence) {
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
    } else if (!found && block?.type === "tool_use" && block.name === selectionTool.name &&
        block.id === result.tool_use_id && block.input && typeof block.input === "object" &&
        !Array.isArray(block.input) && Object.keys(block.input).length === 0) {
      content.push({ type: "tool_use", name: selectionTool.name, id: block.id, input: {} });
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

export function anthropicMessages(apiKey) {
  if (typeof apiKey !== "string" || !apiKey.trim()) throw new Error("Provider credential required");
  return (message, signal) => fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", redirect: "error", signal,
    headers: { "content-type": "application/json", "anthropic-version": "2023-06-01", "x-api-key": apiKey },
    body: JSON.stringify(message),
  });
}
