import canonicalize from "canonicalize";
import { z } from "zod";
import type { AgentEvent, CommitReceipt, SubmitBatch } from "@ls/protocol";

export class SceneError extends Error {
  readonly code: string;
  readonly path: string;
  constructor(code: string, path = "") {
    super(path ? code + " at " + path : code);
    this.code = code;
    this.path = path;
  }
}

export function canonical(value: unknown): string {
  const result = canonicalize(value);
  if (result === undefined) throw new SceneError("E1001");
  return result;
}

export async function sha256(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(canonical(value));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, "0")).join("");
}

const name = z.string().min(1);
const digest = z.string().regex(/^[0-9a-f]{64}$/);
const clock = z.int().nonnegative();
const receipt = z.strictObject({
  version: z.literal(1), sessionId: name, turnId: name, batchId: name, beatNo: z.int().positive(),
  rev: clock, durableRev: clock, eventRange: z.strictObject({ first: clock, last: clock }),
  events: z.array(name).min(1).max(64), refMap: z.record(name, digest), committedOpHash: digest,
  candidateId: name, presentation: z.enum(["pending", "background"]),
});

export function parseReceipt(value: unknown): CommitReceipt {
  const parsed = receipt.safeParse(value);
  if (!parsed.success || canonical(parsed.data) !== canonical(value)) throw new SceneError("E7002");
  return parsed.data;
}
const component = z.strictObject({
  kind: z.enum(["prose", "chart", "diagram", "code", "media", "container", "portal"]),
  componentId: name, version: z.int().positive(), hash: digest,
});
// Alias keys cross a JSON object boundary in CommitReceipt.refMap.
const alias = name.refine(value => value !== "__proto__");
const target = z.union([digest, z.strictObject({ ref: alias })]);
const witness = z.strictObject({
  cueProgress:z.number().min(0).max(1).optional(),
  studioSample:z.strictObject({index:z.int().min(0).max(7),progress:z.number().min(0).max(1),entrance:z.number().min(0).max(1)}).optional(),
  dataCell:z.strictObject({ref:z.strictObject({source:z.literal("filesystem"),schemaId:z.literal("csv.v1"),locator:name,snapshotId:digest}),row:clock,column:clock,header:z.string(),label:z.string()}).optional(),
  component:component.optional(),
  nodeId:digest, modality:z.enum(["pointer","keyboard","text"]), regionId:name.optional(),
  selection:z.strictObject({start:clock,end:clock}).optional(), revision:clock,frameId:clock,
  band:z.enum(["focus","field"]),contentVersion:digest,excerpt:z.string().max(320),scope:z.literal("committed"),
  stamp:z.strictObject({version:z.literal(1),sessionId:name,viewEpoch:name,candidateId:name,
    baseRev:clock,layoutGeneration:clock,displayGeneration:clock}),
});
const spawn = z.strictObject({
  type: z.literal("spawn"), ref: alias, component, props: z.json(), cause: target.optional(),witness:witness.optional(),
});
const promote = z.strictObject({
  type: z.literal("promote"), id: target, deltaQ: z.int().min(1).max(1000),
});
const arrange = z.strictObject({
  type: z.literal("arrange"), id: digest,
  action: z.enum(["focus", "compare", "pin", "unpin", "dismiss", "recover", "bearing"]),
  degrees: z.int().min(0).max(359).optional(),
});
const batch = z.strictObject({
  sessionId: name, correlation: name, baseRev: clock, aliasScope: name.optional(),
  agentBeat: z.strictObject({
    version: z.literal(1), turnId: name, batchId: name, beatNo: z.int().positive(),
  }),
  ops: z.array(z.discriminatedUnion("type", [arrange, spawn, promote, promote.extend({type:z.literal("demote")}),
    z.strictObject({type:z.literal("update"),id:target,props:z.json()}),
    z.strictObject({type:z.enum(["relate","trace"]),id:target,source:target})])).min(1).max(64),
});
const event = z.strictObject({
  eventId: name, sessionId: name, seq: z.int().positive(), schemaVersion: z.literal(1),
  author: z.enum(["agent", "system", "user"]), txn: name, correlation: name, activeMs: clock, wallMs: clock,
  prevHash: digest, hash: digest, type: z.enum(["spawn", "promote","demote","update","relate","trace","arrange"]),
  payload: z.discriminatedUnion("type", [
    arrange,
    spawn.extend({ id: digest, cause: digest.optional(), turnId: name, semanticContentHash: digest }),
    promote.extend({ id: digest }),
    promote.extend({type:z.literal("demote"),id:digest}),
    z.strictObject({type:z.literal("update"),id:digest,props:z.json(),semanticContentHash:digest}),
    z.strictObject({type:z.enum(["relate","trace"]),id:digest,source:digest}),
  ]),
});

const appearance = new Set(["x","y","w","h","width","height","top","left","color","style","opacity","z"]);

// The transport supplies JSON. Reject values that could change when serialized
// or exceed the Rust writer's numeric range before computing a retry identity.
function checkJson(value: unknown, depth = 0): void {
  if (depth > 100) throw new SceneError("E6001");
  if (value === null || typeof value === "string" || typeof value === "boolean") return;
  if (typeof value === "number" && Math.abs(value) <= Number.MAX_SAFE_INTEGER) return;
  if (typeof value !== "object") throw new SceneError("E1001");
  if (!Array.isArray(value) && Object.getPrototypeOf(value) !== Object.prototype) throw new SceneError("E1001");
  for (const item of Object.values(value)) checkJson(item, depth + 1);
}

export function parseBatch(input: unknown): SubmitBatch {
  const ops = (input as { ops?: unknown } | null)?.ops;
  if (Array.isArray(ops) && ops.length > 64) throw new SceneError("E6001", "ops");
  checkJson(input);
  let encoded: string;
  try { encoded = canonical(input); } catch { throw new SceneError("E1001"); }
  if (new TextEncoder().encode(encoded).length > 262144) throw new SceneError("E6001");
  if (Array.isArray(ops)) {
    for (const [i, op] of ops.entries()) {
      if (typeof op?.type !== "string") continue;
      if (/^(u|s)\./.test(op.type)) throw new SceneError("E3001", "ops." + i);
      if (["destroy", "replace", "group"].includes(op.type)) throw new SceneError("E3002", "ops." + i);
    }
  }
  const parsed = batch.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const key = issue.code === "unrecognized_keys" ? issue.keys[0] : undefined;
    const path = key ? [...issue.path, key] : issue.path;
    throw new SceneError(key && appearance.has(key) ? "E1003" : "E1001", path.join("."));
  }
  if (canonical(parsed.data) !== encoded) throw new SceneError("E1001");
  return parsed.data;
}

export function parseEvent(input: unknown): AgentEvent {
  checkJson(input);
  const parsed = event.safeParse(input);
  if (!parsed.success || parsed.data.type !== parsed.data.payload.type || canonical(parsed.data) !== canonical(input)) {
    throw new SceneError("E7002");
  }
  return parsed.data;
}
