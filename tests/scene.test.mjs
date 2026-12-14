import test from "node:test";
import assert from "node:assert/strict";
import { createCatalog } from "@ls/catalog";
import { SceneController } from "@ls/scene-controller";
import { emptyScene, replay, sha256 } from "@ls/core";
import { batch, fixture, spawn } from "./scene-fixture.mjs";

test("gestures require user admission and replay pins, comparison, bearing and dormant recovery", async () => {
  const { controller, writer, host } = fixture();
  const { refMap: { a, b } } = await controller.submit(batch([spawn("a"), spawn("b")]));
  const change = (id, action, degrees) => {
    const rev = controller.snapshot().rev;
    const request = batch([{ type: "arrange", id, action, ...(degrees !== undefined && { degrees }) }], 1, rev);
    request.correlation = request.aliasScope = request.agentBeat.turnId = "gesture-" + rev;
    return controller.submit(request);
  };
  await assert.rejects(change(a, "pin"), { code: "NOT_ADMITTED" });
  const admit = host.admit.bind(host);
  host.admit = request => ({ ...admit(request), author: "user" });
  await change(a, "bearing", 210);
  await change(a, "compare");
  assert.equal(controller.snapshot().comparison, a);
  await change(a, "pin");
  await assert.rejects(change(a, "dismiss"), { code: "PINNED" });
  await change(a, "unpin");
  await change(a, "dismiss");
  assert.equal(controller.snapshot().nodes.get(a).state, "dormant");
  await assert.rejects(change(b, "dismiss"), { code: "LAST_NODE" });
  await change(a, "recover");
  assert.equal(controller.snapshot().focusId, a);
  assert.equal(controller.snapshot().nodes.get(a).bearing, 210);
  assert.equal(controller.snapshot().nodes.get(a).touches.length,4);
  assert.equal(controller.snapshot().nodes.get(a).provenance.seq,1);
  assert.equal(controller.snapshot().nodes.get(a).provenance.author,"agent");
  assert.deepEqual(await replay(emptyScene("s"), writer.ranges), controller.snapshot());
});

test("updates retain identity and typed links through replay",async()=>{
  const {controller,writer}=fixture();
  const first=await controller.submit(batch([spawn("sun"),spawn("moon")]));
  const {sun,moon}=first.refMap;
  const before=controller.snapshot().nodes.get(moon);
  await controller.submit(batch([{type:"update",id:moon,props:{text:"Moon in shadow"}},
    {type:"trace",id:moon,source:sun},{type:"relate",id:moon,source:sun},{type:"demote",id:moon,deltaQ:200}],2,2));
  const state=controller.snapshot();
  assert.equal(state.focusId,sun);
  const after=state.nodes.get(moon);
  assert.equal(after.bornSeq,before.bornSeq);
  assert.notEqual(after.semanticContentHash,before.semanticContentHash);
  assert.equal(after.contentRev,2);
  assert.equal(after.provenance.seq,3);
  assert.equal(after.provenance.author,"agent");
  assert.deepEqual(after.links,[{kind:"trace",source:sun},{kind:"relate",source:sun}]);
  assert.deepEqual(await replay(emptyScene("s"),writer.ranges),state);
});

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

test("offline notes and agent beats share one replayable log without sharing author authority", async () => {
  const { controller, host, writer } = fixture();
  await controller.submit(batch([spawn()]));
  const local = batch([spawn("item")], 1, 1);
  local.aliasScope = local.agentBeat.turnId = "local-test";
  await assert.rejects(controller.submit({ ...local, author: "system" }), { code: "E1001" });
  const admit = host.admit.bind(host);
  host.admit = request => ({ ...admit(request), author: "system" });
  await assert.rejects(controller.submit({ ...local, ops: [spawn("other")] }), { code: "NOT_ADMITTED" });
  await controller.submit(local);
  const legacy = structuredClone(writer.ranges);
  const { hash, ...body } = legacy[1].events[0];
  body.payload.ref = "note";
  legacy[1].events[0].hash = await sha256(body);
  assert.equal((await replay(emptyScene("s"), legacy)).rev, 2);
  host.admit = admit;
  await controller.submit(batch([spawn("after")], 2, 2));
  assert.deepEqual(writer.ranges.map(range => range.events[0].author), ["agent", "system", "agent"]);
  assert.deepEqual(await replay(emptyScene("s"), writer.ranges, 3), controller.snapshot());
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

async function foreground() {
  const { host, writer } = fixture();
  const catalog = await createCatalog("a".repeat(64), "f".repeat(64));
  const display = { epoch: "main", w: 1440, h: 900, boxW: 620, boxH: 140, bottom: 24,
    generation: 4, reducedMotion: false };
  const admit = host.admit.bind(host);
  host.admit = request => ({ ...admit(request), view: { display, sourceFrame: 0, rendered: [] } });
  const controller = new SceneController(emptyScene("s"), host, writer, catalog);
  const request = batch([{ ...spawn(), component: catalog.ref }]);
  return { controller, host, writer, catalog, display, request };
}

test("pacing reuses a witnessed structural pattern independently of text and node ID", async () => {
  async function create(label, exposures) {
    const {controller, host, writer, request} = await foreground();
    const admit = host.admit;
    host.admit = req => {
      const admission = admit(req);
      admission.view.exposures = exposures;
      return admission;
    };
    const commit = writer.commit.bind(writer);
    let plan;
    writer.commit = write => {
      plan = write.gate.plan;
      return commit(write);
    };
    request.ops[0].props = { text: label.repeat(300) };
    await controller.submit(request);
    return plan;
  }
  const initial = await create("a", {});
  const repeated = await create("b", { [initial.pattern]: 9000 });
  assert.match(initial.pattern, /^[a-f0-9]{64}$/);
  assert.equal(repeated.pattern, initial.pattern);
  assert.ok(repeated.duration > 0 && repeated.duration < initial.duration);
});

test("foreground proof binds the exact normalized operations, timeline and display", async () => {
  const { controller, writer, request, display, catalog } = await foreground();
  const commit = writer.commit.bind(writer);
  let calls = 0;
  writer.commit = async write => {
    calls++;
    assert.equal(controller.snapshot().rev, 0);
    assert.equal(write.presentation, "pending");
    const { proof, plan } = write.gate;
    assert.equal(proof.planHash, await sha256(plan));
    assert.equal(proof.viewHash, await sha256({ display, sourceFrame: 0, rendered: [] }));
    assert.equal(proof.opsHash, await sha256(write.events.map(e => e.payload)));
    assert.equal(proof.catalogHash, catalog.hash);
    assert.equal(plan.tracks[0].item.id, write.refMap.title);
    assert.equal(plan.stamp.candidateId, write.admission.candidateId);
    return commit(write);
  };
  const receipt = await controller.submit(request);
  assert.equal(receipt.presentation, "pending");
  assert.deepEqual(await controller.submit(request), receipt);
  assert.equal(calls, 1);
});

test("compact local follow-up can materialize as the selected flow contracts", async () => {
  const { host, writer } = fixture();
  const catalog = await createCatalog("a".repeat(64), "f".repeat(64));
  const display = { epoch: "main", w: 390, h: 480, boxW: 360, boxH: 164, bottom: 12,
    generation: 1, reducedMotion: false };
  const view = { display, sourceFrame: 0, rendered: [] };
  const admit = host.admit.bind(host);
  host.admit = request => ({ ...admit(request), author: "system", view });
  const commit = writer.commit.bind(writer);
  let tracks;
  writer.commit = async write => {
    tracks = write.gate.plan.tracks;
    return commit(write);
  };
  const controller = new SceneController(emptyScene("s"), host, writer, catalog);
  const save = (n, component, props, cause) => {
    const request = batch([{ type: "spawn", ref: "item", component, props, ...(cause && { cause }) }], n, n-1);
    request.agentBeat.turnId = request.aliasScope = "local-" + n;
    return controller.submit(request);
  };
  const first = await save(1, catalog.refFor("diagram"), { steps: ["Build", "Test", "Deploy"] });
  view.rendered = tracks.map(t => ({ item: t.item, pose: t.to, velocity: {} }));
  view.sourceFrame = 2;
  const second = await save(2, catalog.ref, { text: "Review the test report" }, first.refMap.item);
  assert.equal(tracks.find(t => t.item.id === first.refMap.item).verb, "contract");
  assert.equal(tracks.find(t => t.item.id === second.refMap.item).verb, "materialize");
  assert.equal(controller.snapshot().nodes.get(second.refMap.item).causeOf, first.refMap.item);
});

test("a contrast blocker, stale turn or impossible layout leaves the candidate private", async () => {
  const { controller, host, writer, request, catalog, display } = await foreground();
  const manifest = catalog.manifest;
  catalog.manifest = () => {
    const seed = manifest();
    seed.theme.color.text = seed.theme.color.surface;
    return seed;
  };
  await assert.rejects(controller.submit(request), { code: "LOW_CONTRAST" });
  catalog.manifest = manifest;
  display.h = 270;
  await assert.rejects(controller.submit(request), { code: "UNSAFE_LAYOUT" });
  display.h = 900;
  host.isCurrent = () => false;
  await assert.rejects(controller.submit(request), { code: "NOT_ADMITTED" });
  assert.equal(controller.snapshot().rev, 0);
  assert.deepEqual(writer.ranges, []);
});
