// Loaded only by the offline integration test in its trusted provider runner.
import assert from "node:assert/strict";
const model = "claude-sonnet-4-6";
globalThis.fetch = async (url, request) => {
  assert.equal(url, "https://api.anthropic.com/v1/messages");
  assert.equal(request.headers["x-api-key"], "fixture-only");
  const body = JSON.parse(request.body);
  assert.equal(body.model, model);
  assert.match(JSON.stringify(body.messages), /Apples ripen in September/);
  const message = { id: "msg_fixture", type: "message", role: "assistant", model,
    content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 20, output_tokens: 0 } };
  const block = { type: "text", text: "In September." };
  if (!body.stream) return Response.json({ ...message, content: [block], stop_reason: "end_turn" });
  const events = [
    { type: "message_start", message },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: block.text } },
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 4 } },
    { type: "message_stop" },
  ];
  // SSE comments are ignored by the CLI. Exercise a valid response whose
  // quotation marks would exceed the pipe limit if escaped twice as JSON.
  const comment = ": " + '"'.repeat(540 * 1024) + "\n\n";
  return new Response(comment + events.map(e => "event: " + e.type + "\ndata: " + JSON.stringify(e) + "\n\n").join(""));
};
