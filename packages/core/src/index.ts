import type { AgentEvent, ComponentRef, Json, NormalizedOp, SubmitBatch, Target } from "@ls/protocol";
import { parseEvent, SceneError, sha256 } from "./validation.ts";
export { canonical, parseBatch, parseReceipt, SceneError, sha256 } from "./validation.ts";

export interface NodeRecord {
  readonly id: string;
  readonly component: ComponentRef;
  readonly kind: ComponentRef["kind"];
  readonly props: Json;
  readonly semanticContentHash: string;
  readonly causeOf?: string;
  readonly bornSeq: number;
  readonly lastSeq: number;
  readonly contentRev: number;
  readonly state: "live";
  readonly pinned: false;
  readonly touches: readonly [];
  readonly intentQ: number;
  readonly intentAtMs: number;
}

export interface SceneState {
  readonly sessionId: string;
  readonly rev: number;
  readonly activeMs: number;
  readonly hash: string;
  readonly nodes: ReadonlyMap<string, NodeRecord>;
  readonly aliases: ReadonlyMap<string, ReadonlyMap<string, string>>;
}

export function emptyScene(sessionId: string): SceneState {
  return { sessionId, rev: 0, activeMs: 0, hash: "0".repeat(64), nodes: new Map(), aliases: new Map() };
}

// Pure transition shared by preparation and replay. No catalog, clock or I/O.
function fold(state: SceneState, event: AgentEvent): SceneState {
  const op = event.payload;
  const nodes = new Map(state.nodes);
  let aliases = state.aliases;
  if (op.type === "spawn") {
    const scope = new Map(aliases.get(op.turnId));
    if (scope.has(op.ref) || nodes.has(op.id) || (op.cause && !nodes.has(op.cause))) {
      throw new SceneError("E7002");
    }
    scope.set(op.ref, op.id);
    aliases = new Map(aliases).set(op.turnId, scope);
    nodes.set(op.id, {
      id: op.id, kind: op.component.kind, component: op.component, props: op.props,
      semanticContentHash: op.semanticContentHash, ...(op.cause && { causeOf: op.cause }),
      state: "live", pinned: false, touches: [], contentRev: 1,
      bornSeq: event.seq, lastSeq: event.seq, intentQ: 0, intentAtMs: event.activeMs,
    });
  } else {
    const node = nodes.get(op.id);
    if (!node) throw new SceneError("E7002");
    nodes.set(op.id, { ...node, lastSeq: event.seq, intentAtMs: event.activeMs,
      intentQ: Math.min(1000, node.intentQ + op.deltaQ) });
  }
  return { sessionId: state.sessionId, rev: event.seq, activeMs: event.activeMs, hash: event.hash, nodes, aliases };
}

export interface CatalogReader {
  // Match the full registered identity, then validate without coercion or defaults.
  accepts(component: ComponentRef, props: Json): boolean;
}

export interface Stamps {
  /** Assigned by the native broker. Never part of a caller's SubmitBatch. */
  readonly author?: "agent" | "system";
  readonly txn: string;
  readonly eventIds: readonly string[];
  readonly activeMs: number;
  readonly wallMs: number;
}

function nodeId(sessionId: string, txn: string, ordinal: number, semanticContentHash: string) {
  return sha256({ sessionId, txn, ordinal, semanticContentHash });
}

export async function prepare(state: SceneState, batch: SubmitBatch, stamps: Stamps, catalog: CatalogReader) {
  if (batch.sessionId !== state.sessionId || batch.baseRev !== state.rev) throw new SceneError("STALE");
  const { turnId } = batch.agentBeat;
  if (stamps.author === "system" && (batch.ops.length !== 1 || batch.ops[0].type !== "spawn" ||
      batch.ops[0].ref !== "item" || !turnId.startsWith("local-"))) throw new SceneError("NOT_ADMITTED");
  if (batch.aliasScope !== undefined && batch.aliasScope !== turnId) throw new SceneError("E2001", "aliasScope");
  if (stamps.activeMs < state.activeMs || stamps.eventIds.length !== batch.ops.length ||
      new Set(stamps.eventIds).size !== stamps.eventIds.length) throw new SceneError("E4001");

  let working = state;
  const events: AgentEvent[] = [];
  const bindings = new Map<string, string>();
  const affected = new Set<string>();
  for (const [ordinal, input] of batch.ops.entries()) {
    const path = "ops." + ordinal;
    const scope = working.aliases.get(turnId);
    function resolve(target: Target): string {
      const id = typeof target === "string" ? target : batch.aliasScope && scope?.get(target.ref);
      if (!id || !working.nodes.has(id)) throw new SceneError("E2001", path);
      return id;
    }
    let payload: NormalizedOp;
    if (input.type === "spawn") {
      if (!batch.aliasScope || scope?.has(input.ref)) throw new SceneError("E2002", path + ".ref");
      const { component, props, ref } = input;
      if (!catalog.accepts(component, props)) throw new SceneError("E2003", path + ".component");
      const cause = input.cause === undefined ? undefined : resolve(input.cause);
      const semanticContentHash = await sha256({ component, props });
      const id = await nodeId(batch.sessionId, stamps.txn, ordinal, semanticContentHash);
      payload = { type: "spawn", id, component, props, ref, turnId, semanticContentHash, ...(cause && { cause }) };
      bindings.set(ref, id);
    } else {
      const id = resolve(input.id);
      if (state.nodes.has(id)) affected.add(id);
      payload = { type: "promote", id, deltaQ: input.deltaQ };
    }
    const body = {
      eventId: stamps.eventIds[ordinal], sessionId: batch.sessionId, seq: working.rev + 1,
      schemaVersion: 1, author: stamps.author ?? "agent", txn: stamps.txn, correlation: batch.correlation,
      activeMs: stamps.activeMs, wallMs: stamps.wallMs, prevHash: working.hash, type: payload.type, payload,
    } as const;
    const event = parseEvent({ ...body, hash: await sha256(body) });
    working = fold(working, event);
    events.push(event);
  }
  if (state.nodes.size && affected.size * 5 >= state.nodes.size * 2) throw new SceneError("E3002");
  return { events, refMap: Object.fromEntries(bindings), state: working };
}

// Each item is one complete durable receipt range. Never return a mid-beat state.
export interface CommittedRange {
  readonly first: number;
  readonly last: number;
  readonly events: readonly AgentEvent[];
}

export async function replay(state: SceneState, ranges: readonly CommittedRange[], at?: number): Promise<SceneState> {
  const seen = new Set<string>();
  const transactions = new Set<string>();
  for (const range of ranges) {
    if (at === state.rev) return state;
    if (range.first !== state.rev + 1 || !range.events.length ||
        range.last !== state.rev + range.events.length || (at !== undefined && at < range.last)) {
      throw new SceneError("E7002");
    }
    const txn = range.events[0].txn;
    if (transactions.has(txn)) throw new SceneError("E7002");
    transactions.add(txn);
    for (const [ordinal, raw] of range.events.entries()) {
      const event = parseEvent(raw);
      const { hash, ...body } = event;
      if (body.sessionId !== state.sessionId || body.seq !== state.rev + 1 || body.txn !== txn ||
          body.activeMs < state.activeMs || body.prevHash !== state.hash || seen.has(body.eventId) ||
          hash !== await sha256(body)) throw new SceneError("E7002");
      seen.add(body.eventId);
      const op = body.payload;
      // Step 15 persisted "note" for local prose. Preserve the original hash chain.
      if (body.author === "system" && (range.events.length !== 1 || op.type !== "spawn" ||
          (op.ref !== "item" && !(op.ref === "note" && op.component.kind === "prose")) ||
          !op.turnId.startsWith("local-"))) throw new SceneError("E7002");
      if (op.type === "spawn" && (op.semanticContentHash !== await sha256({ component: op.component, props: op.props }) ||
          op.id !== await nodeId(state.sessionId, txn, ordinal, op.semanticContentHash))) throw new SceneError("E7002");
      state = fold(state, event);
    }
  }
  if (at !== undefined && at !== state.rev) throw new SceneError("E7002");
  return state;
}
