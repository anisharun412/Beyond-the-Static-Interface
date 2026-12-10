import assert from "node:assert/strict";
import test from "node:test";
import { acknowledgeHandoff } from "../services/agent-runtime/src/index.ts";
import { anthropicMessages, boundedMessages } from "../services/scene-controller/provider-gateway.mjs";
import { openTurnGateway } from "../services/agent-runtime/ingress.mjs";

const turn = "01J00000000000000000000001";
const node = { id: "note", kind: "prose", excerpt: "早上好" };
const handoff = { version: 1, type: "open", turn, revision: 2, nodes: [node],
  scope: { nodeId: "note", revision: 2, contentVersion: "v1", excerpt: "好" }, tools: [] };

test("P3 acknowledges the current turn and grounded reference without echoing content", () => {
  assert.deepEqual(acknowledgeHandoff(handoff),
    { version: 1, type: "received", turn, revision: 2, nodeCount: 1, scopedNode: "note" });
  assert.equal(acknowledgeHandoff({ ...handoff, nodes: [], scope: null }).scopedNode, null);
});

test("the trusted gateway accepts text only for its assigned model", () => {
  const body = { model: "fixture", messages: [{ role: "user", content: "Hello" }], max_tokens: 99999 };
  assert.equal(boundedMessages(body, "fixture").max_tokens, 2048);
  for (const edit of [{ model: "other" }, { tools: [{ name: "tool" }] }, { container: "other" },
    { messages: [{ role: "user", content: [{ type: "image", source: { type: "url" } }] }] }]) {
    assert.equal(boundedMessages({ ...body, ...edit }, "fixture"), null);
  }
});

test("the provider runner authenticates only the fixed HTTPS Messages request", async t => {
  const send = anthropicMessages("fixture-credential");
  const signal = new AbortController().signal;
  const post = t.mock.method(globalThis, "fetch", async () => Response.json({}));
  const body = { model: "fixture", messages: [{ role: "user", content: "Hello" }] };
  await send(body, signal);
  const [url, request] = post.mock.calls[0].arguments;
  assert.equal(url, "https://api.anthropic.com/v1/messages");
  assert.equal(request.method, "POST");
  assert.equal(request.headers["x-api-key"], "fixture-credential");
  assert.equal(request.redirect, "error");
  assert.equal(request.signal, signal);
  assert.deepEqual(JSON.parse(request.body), body);
});

test("package-local ingress rejects a missing ticket, wrong model and unrelated route", async () => {
  const controller = new AbortController();
  let forwarded = 0;
  const gateway = await openTurnGateway({ model: "fixture", signal: controller.signal, send: async () => {
    forwarded++;
    return Response.json({ ok: true });
  } });
  const post = (path, token, model) => fetch(gateway.url + path, { method: "POST",
    headers: { authorization: "Bearer " + token }, body: JSON.stringify({ model }) });
  try {
    assert.equal((await post("/v1/messages", "wrong", "fixture")).status, 401);
    assert.equal((await post("/admin", gateway.ticket, "fixture")).status, 404);
    assert.equal((await post("/v1/messages", gateway.ticket, "other")).status, 403);
    assert.equal((await post("/v1/messages", gateway.ticket, "fixture")).status, 200);
    assert.equal(forwarded, 1);
  } finally { controller.abort(); gateway.close(); }
});

test("P3 rejects stale context, oversized projections and tool grants", () => {
  for (const edit of [{ revision: 3 }, { scope: {} }, { turn: "" }, { tools: ["submit"] },
    { nodes: Array(25).fill(node) }, { nodes: [{ ...node, excerpt: "😀".repeat(161) }] }]) {
    assert.throws(() => acknowledgeHandoff({ ...handoff, ...edit }));
  }
});
