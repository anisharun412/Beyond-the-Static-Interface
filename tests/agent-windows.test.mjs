import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { runWindowsTurn } from "../services/scene-controller/windows-turn.mjs";

const executable = fileURLToPath(new URL("../target/debug/dyui-desktop.exe", import.meta.url));
const resources = fileURLToPath(new URL("../target/debug/controller", import.meta.url));
const model = "claude-sonnet-4-6";
const handoff = { type: "open", version: 1, revision: 7, turn: "01J00000000000000000000001",
  nodes: [{ id: "note", kind: "prose", excerpt: "Apples ripen in September." }], scope: null, tools: [] };
const options = { executable, resources, model, handoff, utterance: "When do the apples ripen?" };

function fixture(body) {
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
  return new Response(events.map(e => "event: " + e.type + "\ndata: " + JSON.stringify(e) + "\n\n").join(""));
}

test("the packaged SDK completes one authenticated Windows turn with a fixture provider", async () => {
  const answer = await runWindowsTurn({ ...options, send: fixture, signal: new AbortController().signal });
  assert.deepEqual(answer, { turn: handoff.turn, revision: 7, text: "In September." });
});

test("cancelling during provider I/O closes the Windows turn", async () => {
  const controller = new AbortController();
  let reached = false;
  const pending = runWindowsTurn({ ...options, signal: controller.signal, send: (_, signal) => {
    reached = true;
    return new Promise((_, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      setImmediate(() => controller.abort(new Error("Turn cancelled")));
    });
  } });
  await assert.rejects(pending, /Turn cancelled/);
  assert.equal(reached, true);
});
