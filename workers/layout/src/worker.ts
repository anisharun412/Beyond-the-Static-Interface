import { solve } from "@ls/layout";
import type { SolveRequest } from "@ls/protocol";

self.onmessage = ({ data }: MessageEvent<SolveRequest>) => {
  self.postMessage(solve(data));
};
