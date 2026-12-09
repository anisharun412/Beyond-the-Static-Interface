import assert from "node:assert/strict";
import test from "node:test";
import { acknowledgeHandoff } from "../services/agent-runtime/src/index.ts";

const turn = "01J00000000000000000000001";
const node = { id: "note", kind: "prose", excerpt: "早上好" };
const handoff = { version: 1, type: "open", turn, revision: 2, nodes: [node],
  scope: { nodeId: "note", revision: 2, contentVersion: "v1", excerpt: "好" }, tools: [] };

test("P3 acknowledges the current turn and grounded reference without echoing content", () => {
  assert.deepEqual(acknowledgeHandoff(handoff),
    { version: 1, type: "received", turn, revision: 2, nodeCount: 1, scopedNode: "note" });
  assert.equal(acknowledgeHandoff({ ...handoff, nodes: [], scope: null }).scopedNode, null);
});

test("P3 rejects stale context, oversized projections and tool grants", () => {
  for (const edit of [{ revision: 3 }, { scope: {} }, { turn: "" }, { tools: ["submit"] },
    { nodes: Array(25).fill(node) }, { nodes: [{ ...node, excerpt: "😀".repeat(161) }] }]) {
    assert.throws(() => acknowledgeHandoff({ ...handoff, ...edit }));
  }
});
