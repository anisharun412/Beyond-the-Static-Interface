import test from "node:test";
import assert from "node:assert/strict";
import { emptyScene, replay } from "@ls/core";
import { batch, fixture, spawn } from "./scene-fixture.mjs";

test("spawn and promote resolve in order and replay only at complete boundaries", async () => {
  const { controller, writer } = fixture();
  const request = batch();
  const result = controller.submit(request);
  request.ops[0].props.text = "mutated";
  const receipt = await result;
  const state = controller.snapshot();
  const node = state.nodes.get(receipt.refMap.title);
  assert.equal(node.props.text, "Hello 图");
  assert.equal(node.intentQ, 700);
  assert.equal(state.aliases.get("t").get("title"), node.id);
  assert.deepEqual(await replay(emptyScene("s"), writer.ranges, 2), state);
  await assert.rejects(replay(emptyScene("s"), writer.ranges, 1), { code: "E7002" });
  state.nodes.clear();
  assert.equal(controller.snapshot().nodes.size, 1);
});

test("invalid input, forged authority and unsafe numbers never reach the writer", async () => {
  const { controller, writer } = fixture();
  for (const [request, code] of [
    [{ ...batch(), author: "user" }, "E1001"], [{ ...batch(), sessionId: "other" }, "E3001"],
    [batch([{ ...spawn(), width: 10 }]), "E1003"], [batch([{ type: "s.theme" }]), "E3001"],
    [batch([{ type: "destroy" }]), "E3002"], [batch([]), "E1001"],
    [batch(Array(65).fill(spawn())), "E6001"],
    [batch([{ ...spawn(), props: { text: "图".repeat(90000) } }]), "E6001"],
    [batch([{ ...spawn(), props: { text: "x", color: "red" } }]), "E2003"],
    [batch([{ ...spawn(), props: { text: NaN } }]), "E1001"],
    [batch([{ ...spawn(), props: { text: 2 ** 53 } }]), "E1001"],
    [batch([{ ...spawn(), component: { ...spawn().component, hash: "0".repeat(64) } }]), "E2003"],
    [batch([spawn(), spawn()]), "E2002"],
    [batch([spawn("__proto__")]), "E1001"],
    [batch([{ ...spawn(), cause: { ref: "later" } }, spawn("later")]), "E2001"],
    [{ ...batch(), aliasScope: "other" }, "E2001"],
    [batch([spawn()], 1, 9), "STALE"],
  ]) await assert.rejects(controller.submit(request), { code });
  assert.deepEqual(controller.snapshot(), emptyScene("s"));
  assert.equal(writer.ranges.length, 0);
});

test("serialized beats use acknowledged aliases, disallow rebinding and isolate turns", async () => {
  const { controller } = fixture();
  const [first, second] = await Promise.all([
    controller.submit(batch([spawn()])),
    controller.submit(batch([{ ...spawn("detail"), cause: { ref: "title" } }], 2, 1)),
  ]);
  const node = controller.snapshot().nodes.get(second.refMap.detail);
  assert.equal(node.causeOf, first.refMap.title);
  assert.notEqual(node.id, first.refMap.title);
  assert.equal(node.semanticContentHash, controller.snapshot().nodes.get(first.refMap.title).semanticContentHash);
  await assert.rejects(controller.submit(batch([spawn()], 3, 2)), { code: "E2002" });
  const other = batch([{ ...spawn(), cause: { ref: "detail" } }], 1, 2);
  other.aliasScope = other.agentBeat.turnId = "other";
  await assert.rejects(controller.submit(other), { code: "E2001" });
  delete other.ops[0].cause;
  const result = await controller.submit(other);
  assert.notEqual(result.refMap.title, first.refMap.title);
});

test("promotion clamps intent and rejects wholesale changes to existing nodes", async () => {
  const { controller } = fixture();
  await controller.submit(batch([spawn(), spawn("b"), spawn("c")]));
  const promote = { type: "promote", id: { ref: "title" }, deltaQ: 900 };
  await controller.submit(batch([promote, promote], 2, 3));
  assert.equal([...controller.snapshot().nodes.values()][0].intentQ, 1000);
  await assert.rejects(controller.submit(batch([promote, { ...promote, id: { ref: "b" } }], 3, 5)),
    { code: "E3002" });
  assert.equal(controller.snapshot().rev, 5);
});

test("a revoked generation, failed write or mismatched receipt cannot publish the candidate", async () => {
  const { controller, host, writer } = fixture();
  const admit = host.admit.bind(host);
  host.admit = request => { const stamp = admit(request); host.generation++; return stamp; };
  await assert.rejects(controller.submit(batch()), { code: "NOT_ADMITTED" });
  host.admit = admit;
  writer.commit = async () => { throw new Error("disk full"); };
  await assert.rejects(controller.submit(batch()), /disk full/);
  writer.commit = async () => ({ version: 0 });
  await assert.rejects(controller.submit(batch()), { code: "E7002" });
  assert.deepEqual(controller.snapshot(), emptyScene("s"));
});

test("lost reply reconciles after closure without appending or re-admitting", async () => {
  const { controller, host, writer } = fixture();
  const commit = writer.commit.bind(writer);
  writer.commit = async write => { await commit(write); throw new Error("lost reply"); };
  await assert.rejects(controller.submit(batch()), /lost reply/);
  assert.equal(controller.snapshot().rev, 0);
  host.open = false;
  const receipt = await controller.submit(batch());
  assert.deepEqual(await controller.submit(batch()), receipt);
  assert.equal(controller.snapshot().rev, 2);
  assert.equal(writer.ranges.length, 1);
  await assert.rejects(controller.submit(batch([spawn()])), /KeyConflict/);
  await assert.rejects(controller.submit(batch([spawn("new")], 2, 2)), { code: "NOT_ADMITTED" });
});

test("fresh beat rate limit still allows reconciliation", async () => {
  const { controller } = fixture();
  const first = await controller.submit(batch([spawn()]));
  for (let i = 2; i <= 30; i++) {
    await controller.submit(batch([spawn("node" + i)], i, i - 1));
  }
  await assert.rejects(controller.submit(batch([spawn("excess")], 31, 30)), { code: "E6002" });
  assert.deepEqual(await controller.submit(batch([spawn()])), first);
  assert.equal(controller.snapshot().rev, 30);
});

test("retry recovery rejects a receipt that disagrees with the stored event IDs", async () => {
  const { controller, writer } = fixture();
  const receipt = await controller.submit(batch());
  const restarted = fixture(writer).controller;
  writer.lookup = async () => ({ ...receipt, events: ["wrong", "ids"] });
  await assert.rejects(restarted.submit(batch()), { code: "E7002" });
  assert.equal(restarted.snapshot().rev, 0);
});

test("replay rejects corrupted content, broken links and incomplete ranges", async () => {
  const { controller, writer } = fixture();
  await controller.submit(batch());
  for (const mutate of [
    r => { r.events[0].payload.props.text = "changed"; },
    r => { r.events[1].prevHash = "0".repeat(64); },
    r => { r.events.pop(); },
    r => { r.events[0].author = "user"; },
  ]) {
    const range = structuredClone(writer.ranges[0]);
    mutate(range);
    await assert.rejects(replay(emptyScene("s"), [range]), { code: "E7002" });
  }
});
