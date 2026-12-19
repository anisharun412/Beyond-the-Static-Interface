import { readSync, writeSync } from "node:fs";
import { csvPage } from "@ls/data-plane";
import { createCatalog } from "@ls/catalog";
import { emptyScene, replay, sha256, SceneError } from "@ls/core";
import { verifyPlan } from "./src/gate.ts";
import { SceneController } from "./src/index.ts";

const limit = 2 * 1024 * 1024;
function read(size) {
  const bytes = Buffer.alloc(size);
  for (let offset = 0; offset < size;) {
    const n = readSync(0, bytes, offset, size - offset, null);
    if (!n) process.exit(0);
    offset += n;
  }
  return bytes;
}
function receive() {
  const size = read(4).readUInt32BE();
  if (!size || size > limit) throw new Error("Invalid frame");
  return JSON.parse(read(size).toString("utf8"));
}
function send(data) {
  const body = Buffer.from(JSON.stringify(data));
  if (body.length > limit) throw new Error("Oversized frame");
  const bytes = Buffer.alloc(4 + body.length);
  bytes.writeUInt32BE(body.length);
  body.copy(bytes, 4);
  for (let i = 0; i < bytes.length;) i += writeSync(1, bytes, i, bytes.length - i);
}

// Only the parent can send commands. No listeners, filesystem paths or SQL.
const catalog = await createCatalog(PROSE_DIGEST, FLOW_DIGEST, CSV_DIGEST, STORY_DIGEST, PORTAL_DIGEST, MERMAID_DIGEST, STAGE_DIGEST, PERFORMANCE_DIGEST, FIGURE_DIGEST, ASSEMBLY_DIGEST, CINEMA_DIGEST, TRACE_DIGEST, COMPOSITION_DIGEST, STUDIO_DIGEST);
const init = receive();
if (init.type !== "init") throw new Error("Expected initialization");
send({ type: "catalog", seed: catalog.manifest() });
let state;
let controller;
let admission;
const host = {
  admit: () => admission,
  isCurrent: (_, stamp) => stamp === admission,
};
const writer = {
  // Native dispatch already checked the retry key before invoking the controller.
  async lookup() { return undefined; },
  async commit(write) {
    const frame = { type: "prepared", requestHash: await sha256(write.batch), ...write };
    if (Buffer.byteLength(JSON.stringify(frame)) > limit) throw new SceneError("E6001");
    send(frame);
    const response = receive();
    if (response.type === "rollback") throw new SceneError("ROLLED_BACK");
    if (response.type !== "committed") throw new Error("Invalid commit response");
    return response.receipt;
  },
  async read() { throw new Error("Recovery is driven by the native host"); },
};

for (;;) {
  const msg = receive();
  if (msg.type === "open" && !state && !controller) {
    state = emptyScene(msg.sessionId);
    send({ type: "opened" });
  } else if (msg.type === "restore" && state && !controller) {
    state = await replay(state, [msg.range]);
    send({ type: "restored", rev: state.rev });
  } else if (msg.type === "ready" && state && !controller && state.rev === msg.head) {
    controller = new SceneController(state, host, writer, catalog);
    state = undefined;
    send({ type: "ready", rev: msg.head });
  } else if (msg.type === "restorePlan" && controller) {
    try {
      const scene = controller.snapshot();
      const gate = await verifyPlan(scene, catalog, msg.view, msg.candidateId,
        msg.generation, scene.rev, await sha256([]), true);
      send({ type: "restoration", gate });
    } catch (error) {
      if (!(error instanceof SceneError)) throw error;
      send({ type: "rejected", code: error.code });
    }
  } else if (msg.type === "csvPage" && controller) {
    try { send({type:"csvPage",page:await csvPage(msg.origin, new TextEncoder().encode(msg.text), msg.offset, msg.column)}); }
    catch { send({type:"rejected",code:"Invalid CSV data or coordinates"}); }
  } else if (msg.type === "objects" && controller) {
    const scene = controller.snapshot();
    const visible = new Set(msg.visible);
    const query = msg.query.trim().toLowerCase();
    const rows = [];
    for (const node of scene.nodes.values()) {
      const { props, id, pinned, state, intentQ, lastSeq } = node;
      const label = props.title ?? props.name ?? props.text ?? props.steps.join(" → ");
      if (!label.toLowerCase().includes(query)) continue;
      const dormant = state === "dormant" || !visible.has(id);
      const rank = (1 + intentQ / 1000) / (1 + (scene.rev - lastSeq) / 8);
      rows.push({ id, pinned, dormant, rank, provenance:node.provenance, comparison: scene.comparison === id,
        primary: scene.focusId === id, label: Array.from(label).slice(0, 96).join("") });
    }
    rows.sort((a,b) => Number(b.dormant) - Number(a.dormant) || b.rank - a.rank || a.id.localeCompare(b.id));
    send({ type: "objects", rev: scene.rev, total: rows.length, items: rows.slice(msg.offset, msg.offset + 32) });
  } else if (msg.type === "projection" && controller) {
    const scene = controller.snapshot();
    const live = [...scene.nodes.values()].filter(n => n.state === "live");
    const priority = n => Number(n.id === scene.focusId || n.id === scene.comparison || n.pinned);
    const nodes = live.sort((a, b) => priority(b) - priority(a) || b.lastSeq - a.lastSeq).slice(0, 24)
      .map(({ id, component, props, intentQ, intentAtMs, causeOf,reference,links }) =>
        ({ id, component, props, intentQ, intentAtMs, causeOf,reference,links }));
    send({ type: "projection", rev: scene.rev, activeMs: scene.activeMs, focusId:scene.focusId, nodes, total: live.length });
  } else if (msg.type === "submit" && controller) {
    admission = msg.admission;
    try {
      const receipt = await controller.submit(msg.batch);
      send({ type: "accepted", receipt });
    } catch (error) {
      if (!(error instanceof SceneError)) throw error;
      send({ type: "rejected", code: error.code });
    } finally { admission = undefined; }
  } else {
    throw new Error("Unexpected controller command");
  }
}
