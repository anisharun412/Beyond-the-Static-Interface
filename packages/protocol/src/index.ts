export { effortLevels, textOnlyRequest, geminiEndpoint, usesGeminiThinking } from "./chat.ts";
export { parseVisualBrief, visualBrief, evidenceBrief,type VisualEvidence } from "./visual-reference.ts";

export interface Rect { x: number; y: number; w: number; h: number }
export interface Point { x: number; y: number }
export type Band = "focus" | "field";
/** Immutable filesystem attachment (LLD-C §5.2). Row and column ordinals are zero-based. */
export interface CsvDataRef {
  readonly source: "filesystem";
  readonly locator: string;
  readonly schemaId: "csv.v1";
  readonly snapshotId: string;
}
// Content tokens only. Layout, colors and timing stay in the host.
export const storySymbols = [
  "sun", "solar", "turbine", "moon", "earth", "cloud", "rain", "water", "leaf", "heat",
  "code", "branch", "test", "error", "server", "data", "chip", "signal",
  "box", "truck", "factory", "person", "light", "energy", "time", "node"
] as const;
export interface LayoutInputNode {
  modelView?: "subject" | "travel" | "history";
  visual?: boolean;
  diagram?: boolean;
  preferredFocus?: { w: number; h: number };
  id: string;
  prior: number;
  intentQ: number;
  intentAtMs: number;
  touches: readonly { atActiveMs: number; weightQ: number }[];
  minSize: Record<Band, { w: number; h: number }>;
  pin?: { minLOD: Band; salienceFloorQ: number; maxRadiusQ: number };
  bearing?: number;
}
export interface SolveRequest {
  stamp: {
    version: 1; sessionId: string; viewEpoch: string; candidateId: string;
    baseRev: number; layoutGeneration: number; displayGeneration: number;
  };
  solveId: number;
  safe: Rect;
  exclusions: Rect[];
  nodes: LayoutInputNode[];
  focus: { id: string; omegaQ: number }[];
  links: [string, string][];
  activeMs: number;
  previous?: Record<string, Rect>;
}
export interface Placement {
  id: string; rect: Rect; band: Band; salience: number; anchor: Point;
}
export interface SolveResult {
  stamp: SolveRequest["stamp"];
  solveId: number;
  status: "ok" | "degraded" | "infeasible";
  layout: Placement[];
  evictions: { id: string; reason: "capacity" }[];
  budget: number;
  diagnostic?: "capacity.pinSaturation" | "capacity.focus" | "geometry" | "invalid";
}

/** LLD-A, SubmitBatch.agentBeat. The outer envelope supplies the session ID. */
export interface AgentBeatIdentity {
  readonly version: 1;
  readonly turnId: string;
  readonly batchId: string;
  readonly beatNo: number;
}

/** LLD-A, CommitReceipt. A receipt establishes durability, not frame delivery. */
export interface CommitReceipt extends AgentBeatIdentity {
  readonly sessionId: string;
  readonly rev: number;
  readonly durableRev: number;
  readonly eventRange: Readonly<{ first: number; last: number }>;
  readonly events: readonly string[];
  readonly refMap: Readonly<Record<string, string>>;
  readonly committedOpHash: string;
  readonly candidateId: string;
  readonly presentation: "pending" | "background";
}

export interface ComponentRef {
  readonly kind: "prose" | "chart" | "diagram" | "code" | "media" | "container" | "portal";
  readonly componentId: string;
  readonly version: number;
  readonly hash: string;
}

export type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json };
export type Target = string | { readonly ref: string };
export type LinkKind = "relate" | "trace";
export interface FieldGesture {
  readonly type: "arrange";
  readonly id: string;
  readonly action: "focus" | "compare" | "pin" | "unpin" | "dismiss" | "recover" | "bearing";
  readonly degrees?: number;
}

export type AgentOp =
  | FieldGesture
  | { readonly type: "spawn"; readonly ref: string; readonly component: ComponentRef;
      readonly props: Json; readonly cause?: Target; readonly witness?: RegionContext }
  | { readonly type: "promote" | "demote"; readonly id: Target; readonly deltaQ: number }
  | { readonly type: "update"; readonly id: Target; readonly props: Json }
  | { readonly type: LinkKind; readonly id: Target; readonly source: Target };

export interface SubmitBatch {
  readonly sessionId: string;
  readonly correlation: string;
  readonly agentBeat: AgentBeatIdentity;
  readonly aliasScope?: string;
  readonly baseRev: number;
  readonly ops: readonly AgentOp[];
}

export type NormalizedOp =
  | FieldGesture
  | { readonly type: "spawn"; readonly id: string; readonly turnId: string; readonly ref: string;
      readonly component: ComponentRef; readonly props: Json; readonly semanticContentHash: string;
      readonly cause?: string; readonly witness?: RegionContext }
  | { readonly type: "promote" | "demote"; readonly id: string; readonly deltaQ: number }
  | { readonly type: "update"; readonly id: string; readonly props: Json; readonly semanticContentHash:string }
  | { readonly type: LinkKind; readonly id:string; readonly source:string };

export interface AgentEvent {
  readonly eventId: string;
  readonly sessionId: string;
  readonly seq: number;
  readonly schemaVersion: 1;
  readonly author: "agent" | "system" | "user";
  readonly txn: string;
  readonly correlation: string;
  readonly activeMs: number;
  readonly wallMs: number;
  readonly prevHash: string;
  readonly hash: string;
  readonly type: NormalizedOp["type"];
  readonly payload: NormalizedOp;
}

/** UTF-16 offsets within one displayed text region, matching DOM Range. */
export interface RegionHit {
  cueProgress?: number;
  studioSample?: {index:number;progress:number;entrance:number};
  nodeId: string;
  modality: "pointer" | "keyboard" | "text";
  regionId?: string;
  selection?: { start: number; end: number };
}

export interface RegionContext extends RegionHit {
  dataCell?: {ref:CsvDataRef;row:number;column:number;header:string;label:string};
  component?: ComponentRef;
  stamp: SolveRequest["stamp"];
  revision: number;
  frameId: number;
  band: Band;
  contentVersion: string;
  excerpt: string;
  scope: "committed" | "preview";
}
