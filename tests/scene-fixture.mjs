import { canonical, emptyScene, sha256 } from "@ls/core";
import { BackgroundController } from "@ls/scene-controller";

export const component = {
  kind: "prose", componentId: "fixture.prose", version: 1, hash: await sha256({ kind: "fixture" }),
};
export const catalog = {
  accepts(identity, props) {
    return canonical(identity) === canonical(component) && typeof props?.text === "string" &&
      Object.keys(props).length === 1;
  },
};
export function spawn(ref = "title") {
  return { type: "spawn", ref, component: { ...component }, props: { text: "Hello 图" } };
}
export function batch(ops = [spawn(), { type: "promote", id: { ref: "title" }, deltaQ: 700 }], n = 1, baseRev = 0) {
  return {
    sessionId: "s", correlation: "c", aliasScope: "t", baseRev,
    agentBeat: { version: 1, turnId: "t", batchId: "b" + n, beatNo: n }, ops,
  };
}
export function fixture(writer = memoryWriter()) {
  let next = 0;
  const host = {
    generation: 1,
    open: true,
    admit(request) {
      if (!this.open) return;
      const txn = "txn-" + ++next;
      return { txn, candidateId: "plan-" + next, eventIds: request.ops.map((_, i) => txn + "-" + i),
        activeMs: next, wallMs: 100 + next, generation: this.generation };
    },
    isCurrent(_, stamp) { return this.open && stamp.generation === this.generation; },
  };
  return { host, writer, controller: new BackgroundController(emptyScene("s"), host, writer, catalog) };
}

function memoryWriter() {
  const receipts = new Map();
  return {
    ranges: [],
    async lookup(request) {
      const stored = receipts.get(request.agentBeat.turnId + "/" + request.agentBeat.batchId);
      if (stored && stored.hash !== await sha256(request)) throw new Error("KeyConflict");
      return structuredClone(stored?.receipt);
    },
    async commit({ batch, admission, events, refMap, presentation }) {
      const first = events[0].seq;
      const last = events.at(-1).seq;
      const receipt = { ...batch.agentBeat, sessionId: batch.sessionId, candidateId: admission.candidateId,
        rev: last, durableRev: last, eventRange: { first, last }, events: events.map(e => e.eventId),
        refMap, presentation, committedOpHash: await sha256(events.map(e => e.payload)) };
      receipts.set(batch.agentBeat.turnId + "/" + batch.agentBeat.batchId,
        { hash: await sha256(batch), receipt: structuredClone(receipt) });
      this.ranges.push({ first, last, events: structuredClone(events) });
      return receipt;
    },
    async read(_, after, through) {
      return this.ranges.filter(r => r.first > after && r.last <= through);
    },
  };
}
