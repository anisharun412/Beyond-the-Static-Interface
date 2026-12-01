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
