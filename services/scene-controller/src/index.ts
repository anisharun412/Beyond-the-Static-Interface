import { verifyPlan } from "./gate.ts";
import {compileGraph} from "./simulation/storyboard.ts";
import {checkStudio} from "@ls/catalog";
import {drawingIssue} from "./drawing-review.ts";
import type { View } from "./gate.ts";
import { canonical, parseBatch, parseReceipt, prepare, replay, SceneError, sha256 } from "@ls/core";
import type { CatalogReader, CommittedRange, SceneState, Stamps } from "@ls/core";
import type { AgentEvent, CommitReceipt, SubmitBatch } from "@ls/protocol";

export interface Admission extends Stamps {
  readonly candidateId: string;
  readonly generation: number;
  readonly view?: View;
}

export interface Host {
  // Host-owned turn, catalog/theme readiness, view mode and generation.
  // No admission fields may be supplied by the agent channel.
  admit(batch: SubmitBatch): Admission | undefined;
  isCurrent(batch: SubmitBatch, admission: Admission): boolean;
}

export interface PreparedWrite {
  readonly batch: SubmitBatch;
  readonly admission: Admission;
  readonly events: readonly AgentEvent[];
  readonly refMap: Readonly<Record<string, string>>;
  readonly presentation: CommitReceipt["presentation"];
  readonly gate?: Awaited<ReturnType<typeof verifyPlan>>;
}

export interface WriterPort {
  // Compare the canonical request hash before returning an existing receipt.
  lookup(batch: SubmitBatch): Promise<unknown>;
  // Under the native writer lock recheck the host fence and base revision.
  // Derive component references from each normalized spawn.
  commit(write: PreparedWrite): Promise<unknown>;
  read(sessionId: string, after: number, through: number): Promise<readonly CommittedRange[]>;
}

function matches(batch: SubmitBatch, receipt: CommitReceipt): boolean {
  const b = batch.agentBeat;
  return receipt.version === 1 && receipt.sessionId === batch.sessionId &&
    receipt.turnId === b.turnId && receipt.batchId === b.batchId && receipt.beatNo === b.beatNo &&
    receipt.eventRange.first === batch.baseRev + 1 &&
    receipt.eventRange.last === receipt.rev && receipt.durableRev === receipt.rev &&
    receipt.rev === batch.baseRev + batch.ops.length && receipt.events.length === batch.ops.length;
}

// One instance per authenticated session. A failed submission cannot poison the queue.
export class SceneController {
  #state: SceneState;
  #tail = Promise.resolve();
  #times: number[] = [];
  readonly #host: Host;
  readonly #writer: WriterPort;
  readonly #catalog: CatalogReader;

  constructor(state: SceneState, host: Host, writer: WriterPort, catalog: CatalogReader) {
    this.#state = structuredClone(state);
    this.#host = host;
    this.#writer = writer;
    this.#catalog = catalog;
  }

  snapshot(): SceneState { return structuredClone(this.#state); }

  async submit(input: unknown): Promise<CommitReceipt> {
    const batch = parseBatch(input);
    if (batch.sessionId !== this.#state.sessionId) throw new SceneError("E3001");
    const result = this.#tail.then(() => this.#submit(batch));
    this.#tail = result.then(() => {}, () => {});
    return result;
  }

  async #submit(batch: SubmitBatch): Promise<CommitReceipt> {
    const stored = await this.#writer.lookup(batch);
    if (stored !== undefined) {
      const existing = parseReceipt(stored);
      if (!matches(batch, existing)) throw new SceneError("E7002");
      // Lost reply or restarted controller. Recover the durable prefix, never
      // normalize the retry again or roll back a more recent local head.
      if (existing.rev > this.#state.rev) {
        const ranges = await this.#writer.read(batch.sessionId, this.#state.rev, existing.rev);
        const recovered = await replay(this.#state, ranges, existing.rev);
        const last = ranges.at(-1);
        if (!last || last.first !== existing.eventRange.first ||
            last.events.some((event, i) => event.eventId !== existing.events[i]) ||
            await sha256(last.events.map(e => e.payload)) !== existing.committedOpHash) {
          throw new SceneError("E7002");
        }
        this.#state = recovered;
      }
      return existing;
    }
    const admission = this.#host.admit(batch);
    if (!admission) throw new SceneError("NOT_ADMITTED");
    const now = performance.now();
    this.#times = this.#times.filter(time => now - time < 60_000);
    if (!admission.author || admission.author === "agent") {
      if (this.#times.length >= 30) throw new SceneError("E6002");
      this.#times.push(now);
    }

    const candidate = await prepare(this.#state, batch, admission, this.#catalog);
    // Direct native submissions must meet the same motion checks as the
    // worker route. Do not reinterpret historical snapshots on replay.
    for(const event of candidate.events){
      const op=event.payload;
      if((op.type==="spawn" || op.type==="update") &&
          candidate.state.nodes.get(op.id)?.component.componentId==="studio"){
        const checked=checkStudio(op.props);
        if("error" in checked || drawingIssue(checked.data))throw new SceneError("E2003");
        if(checked.data.semantic){
          try{
            if(canonical(compileGraph(checked.data.semantic))!==canonical(checked.data))
              throw new SceneError("E2003");
          }catch{throw new SceneError("E2003");}
        }
      }
    }
    const events = candidate.events;
    const opHash = await sha256(events.map(event => event.payload));
    const presentation = admission.view ? "pending" : "background";
    let gate: PreparedWrite["gate"];
    if (admission.view) {
      if (!("manifest" in this.#catalog)) throw new SceneError("NOT_ADMITTED");
      gate = await verifyPlan(candidate.state, this.#catalog as Parameters<typeof verifyPlan>[1],
        admission.view, admission.candidateId, admission.generation, batch.baseRev, opHash, false,
        admission.author === "system" || admission.author === "user");
    }
    if (!this.#host.isCurrent(batch, admission)) throw new SceneError("NOT_ADMITTED");
    const receipt = parseReceipt(await this.#writer.commit({
      batch, admission, events, refMap: candidate.refMap, presentation, ...(gate && { gate }),
    }));
    if (!matches(batch, receipt) || receipt.presentation !== presentation || receipt.candidateId !== admission.candidateId ||
        receipt.committedOpHash !== opHash || canonical(receipt.refMap) !== canonical(candidate.refMap) ||
        events.some((event, index) => receipt.events[index] !== event.eventId)) {
      throw new SceneError("E7002");
    }
    this.#state = candidate.state;
    return receipt;
  }
}

export { SceneController as BackgroundController };
