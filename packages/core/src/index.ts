import type { AgentEvent, ComponentRef, Json, LinkKind, NormalizedOp, RegionContext, SubmitBatch, Target } from "@ls/protocol";
import { parseEvent, SceneError, sha256 } from "./validation.ts";
export { canonical, parseBatch, parseReceipt, SceneError, sha256 } from "./validation.ts";

export interface NodeRecord {
  readonly id: string;
  readonly component: ComponentRef;
  readonly kind: ComponentRef["kind"];
  readonly props: Json;
  readonly semanticContentHash: string;
  readonly causeOf?: string;
  readonly reference?:RegionContext;
  readonly links?:readonly {kind:LinkKind;source:string}[];
  readonly bornSeq: number;
  readonly lastSeq: number;
  readonly contentRev: number;
  /** Derived from the last content event, independent of focus or arrangement. */
  readonly provenance: { author:AgentEvent["author"]; seq:number; wallMs:number };
  readonly state: "live" | "dormant";
  readonly pinned: boolean;
  readonly bearing?: number;
  readonly touches: readonly {atActiveMs:number;weightQ:number}[];
  readonly intentQ: number;
  readonly intentAtMs: number;
}

export interface SceneState {
  readonly sessionId: string;
  readonly rev: number;
  readonly activeMs: number;
  readonly focusId?: string;
  readonly comparison?: string;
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
  const provenance = {author:event.author,seq:event.seq,wallMs:event.wallMs};
  const nodes = new Map(state.nodes);
  let aliases = state.aliases;
  let focusId=state.focusId;
  let comparison = state.comparison;
  if (op.type === "spawn") {
    const scope = new Map(aliases.get(op.turnId));
    if (scope.has(op.ref) || nodes.has(op.id) || (op.cause && !nodes.has(op.cause))) {
      throw new SceneError("E7002");
    }
    scope.set(op.ref, op.id);
    focusId=op.id;
    if (op.witness && (op.witness.nodeId!==op.cause || op.witness.stamp.sessionId!==state.sessionId ||
        op.witness.revision>state.rev || nodes.get(op.witness.nodeId)?.semanticContentHash!==op.witness.contentVersion)) {
      throw new SceneError("E7002");
    }
    aliases = new Map(aliases).set(op.turnId, scope);
    nodes.set(op.id, {
      id: op.id, kind: op.component.kind, component: op.component, props: op.props,
      semanticContentHash: op.semanticContentHash, ...(op.cause && { causeOf: op.cause }),
      ...(op.witness && {reference:op.witness}),
      state: "live", pinned: false, touches: [], contentRev: 1, provenance,
      bornSeq: event.seq, lastSeq: event.seq, intentQ: 0, intentAtMs: event.activeMs,
    });
  } else {
    const node = nodes.get(op.id);
    if (!node) throw new SceneError("E7002");
    if (op.type === "arrange") {
      if (event.author !== "user" || !event.correlation.startsWith("gesture-") ||
          (op.action === "bearing") !== (op.degrees !== undefined) ||
          (node.state === "dormant" && op.action !== "recover")) throw new SceneError("E7002");
      const updated = { ...node, lastSeq: event.seq };
      // Gestures already in the log also reconstruct attention on replay.
      if (["recover","compare","focus","pin","bearing"].includes(op.action)) {
        updated.touches = [...node.touches.slice(-3),{atActiveMs:event.activeMs,weightQ:650}];
      }
      switch (op.action) {
        case "dismiss": {
          if (node.pinned) throw new SceneError("PINNED");
          const other = [...nodes.values()].filter(n => n.state === "live" && n.id !== node.id)
            .sort((a,b) => b.intentQ - a.intentQ || b.lastSeq - a.lastSeq)[0];
          if (!other) throw new SceneError("LAST_NODE");
          updated.state = "dormant";
          if (focusId === node.id) focusId = other.id;
          break;
        }
        case "compare":
          comparison = node.id === focusId || comparison === node.id ? undefined : node.id;
          break;
        case "pin":
          updated.pinned = true;
          break;
        case "unpin":
          updated.pinned = false;
          break;
        case "bearing":
          updated.bearing = op.degrees;
          break;
        case "recover":
        case "focus":
          focusId = node.id;
          comparison = undefined;
          updated.state = "live";
          break;
      }
      nodes.set(node.id, updated);
    } else if (node.state !== "live") {
      throw new SceneError("E2001");
    } else if(op.type==="update"){
      focusId=node.id;
      nodes.set(node.id,{...node,props:op.props,semanticContentHash:op.semanticContentHash,
        contentRev:node.contentRev+1,lastSeq:event.seq,provenance});
    }else if("source" in op){
      const links=node.links ?? [];
      if(op.source===node.id || !nodes.has(op.source) || links.length>=64 ||
        links.some(link=>link.kind===op.type && link.source===op.source)) throw new SceneError("E2002");
      nodes.set(node.id,{...node,links:[...links,{kind:op.type,source:op.source}],lastSeq:event.seq});
    }else{
      const delta=op.type==="promote"?op.deltaQ:-op.deltaQ;
      if(op.type==="promote")focusId=node.id;
      else if(focusId===node.id)focusId=[...nodes.values()].filter(n=>n.id!==node.id && n.state==="live")
        .sort((a,b)=>b.intentQ-a.intentQ || b.lastSeq-a.lastSeq)[0]?.id ?? node.id;
      nodes.set(op.id, { ...node, lastSeq: event.seq, intentAtMs: event.activeMs,
        intentQ: Math.max(0,Math.min(1000, node.intentQ + delta)) });
    }
  }
  if (comparison && (comparison === focusId || nodes.get(comparison)?.state !== "live")) comparison = undefined;
  return { ...(comparison && { comparison }), sessionId: state.sessionId, rev: event.seq, activeMs: event.activeMs, hash: event.hash, nodes, aliases,focusId };
}

export interface CatalogReader {
  // Match the full registered identity, then validate without coercion or defaults.
  accepts(component: ComponentRef, props: Json, previous?:Json): boolean;
}

export interface Stamps {
  /** Assigned by the native broker. Never part of a caller's SubmitBatch. */
  readonly author?: "agent" | "system" | "user";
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
  const gesture = batch.ops.length === 1 && batch.ops[0].type === "arrange";
  if (stamps.author === "user" ? !gesture || !turnId.startsWith("gesture-") || turnId !== batch.correlation
    : batch.ops.some(op => op.type === "arrange")) throw new SceneError("NOT_ADMITTED");
  if (stamps.author === "system" && (batch.ops.length !== 1 || !(batch.ops[0].type === "spawn" && batch.ops[0].ref === "item" ||
       batch.ops[0].type === "update" && typeof batch.ops[0].id === "string" && ["csv","mermaid"].includes(state.nodes.get(batch.ops[0].id)?.component.componentId ?? "")) || !turnId.startsWith("local-"))) throw new SceneError("NOT_ADMITTED");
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
      payload = { type: "spawn", id, component, props, ref, turnId, semanticContentHash, ...(cause && { cause }),
        ...(input.witness && {witness:input.witness}) };
      bindings.set(ref, id);
    } else {
      const id = resolve(input.id);
      if (state.nodes.has(id)) affected.add(id);
      if (input.type === "arrange") {
        payload = input;
      } else if(input.type==="update"){
        const {component,props}=working.nodes.get(id)!;
        if(!catalog.accepts(component,input.props,props)) throw new SceneError("E2003",path+".props");
        payload={type:"update",id,props:input.props,semanticContentHash:await sha256({component,props:input.props})};
      }else if("source" in input){
        payload={type:input.type,id,source:resolve(input.source)};
      }else{
        payload = { type: input.type, id, deltaQ: input.deltaQ };
      }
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
  if (affected.size > 1 && affected.size * 5 >= state.nodes.size * 2) throw new SceneError("E3002");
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
      if (body.author === "user" && (op.type !== "arrange" || range.events.length !== 1)) throw new SceneError("E7002");
      if (body.author === "system") {
        const localSpawn = op.type === "spawn" && op.turnId.startsWith("local-") &&
          (op.ref === "item" || (op.ref === "note" && op.component.kind === "prose"));
        const refresh = op.type === "update" && body.correlation.startsWith("local-") && ["csv","mermaid"].includes(state.nodes.get(op.id)?.component.componentId ?? "");
        if (range.events.length !== 1 || (!localSpawn && !refresh)) throw new SceneError("E7002");
      }
      if (op.type === "spawn" && (op.semanticContentHash !== await sha256({ component: op.component, props: op.props }) ||
          op.id !== await nodeId(state.sessionId, txn, ordinal, op.semanticContentHash))) throw new SceneError("E7002");
      if(op.type==="update" && (!state.nodes.has(op.id) || op.semanticContentHash!==await sha256({
        component:state.nodes.get(op.id)!.component,props:op.props}))) throw new SceneError("E7002");
      state = fold(state, event);
    }
  }
  if (at !== undefined && at !== state.rev) throw new SceneError("E7002");
  return state;
}
