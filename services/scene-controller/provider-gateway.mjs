export function boundedMessages(body, model) {
  if (body?.model !== model || !Array.isArray(body.messages) || !body.messages.length ||
      (body.tools !== undefined && (!Array.isArray(body.tools) || body.tools.length)) ||
      body.mcp_servers !== undefined || body.container !== undefined) return null;
  const messages = [];
  for (const entry of body.messages) {
    if (!["user", "assistant"].includes(entry?.role)) return null;
    const content = textContent(entry.content);
    if (!content) return null;
    messages.push({ role: entry.role, content });
  }
  const system = textContent(body.system);
  if (body.system !== undefined && !system) return null;
  return { model, messages, system, stream: body.stream === true,
    max_tokens: Math.min(Number.isSafeInteger(body.max_tokens) ? body.max_tokens : 1024, 2048) };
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
