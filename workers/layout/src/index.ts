import type { SolveRequest, SolveResult } from "@ls/protocol";

export function current(q: SolveRequest, r: SolveResult) {
  return r.solveId === q.solveId && Object.entries(q.stamp).every(([key,value]) =>
    r.stamp[key as keyof SolveRequest["stamp"]] === value);
}

// Keep at most one solve in flight and one pending. Superseded geometry
// never reaches the renderer, even if a resize arrives before the result.
export function createSolver(publish: (result: SolveResult) => void, failed: () => void,
  worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" })) {
  let active: SolveRequest | undefined;
  let pending: SolveRequest | undefined;
  function submit(request: SolveRequest) {
    if (active) pending = request;
    else { active = request; worker.postMessage(request); }
  }
  worker.onmessage = ({ data }: MessageEvent<SolveResult>) => {
    if (!active || !current(active,data)) return;
    active = undefined;
    const next = pending;
    pending = undefined;
    if (next) submit(next);
    else publish(data);
  };
  worker.onerror = failed;
  return { submit, dispose() { active = pending = undefined; worker.terminate(); } };
}
