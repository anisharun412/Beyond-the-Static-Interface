interface ElementIntent {
  id: string;
  parent?: string;
  after?: string;
  text?: string | string[];
  layers?: { frames?: number[][] }[];
}

// Normalize the longest dependency chain to the available track budget.
// Parents open with their children. Explicit predecessors finish first.
export function compileComposition(parts: readonly ElementIntent[]) {
  const tracks = new Map<string, {start:number; end:number}>();
  let span = 0;
  for (const p of parts) {
    const start = Math.max(p.after ? tracks.get(p.after)!.end : 0, p.parent ? tracks.get(p.parent)!.start : 0);
    const frames = Math.max(0,...(p.layers ?? []).map(l => l.frames?.length ?? 0));
    const chars = typeof p.text === "string" ? p.text.length : Math.max(0,...(p.text ?? []).map(t => t.length));
    const end = start + 300 + Math.min(300, chars * 3) + (p.layers ? 260 + frames * 70 : 0);
    tracks.set(p.id,{start,end});
    span = Math.max(span,end);
  }
  return { duration:Math.min(1250,span), tracks:Array.from(tracks, ([id,{start,end}]) =>
    ({id, start:start/span, end:end/span})) };
}

export function viewTransition(reduced: boolean, change: number) {
  return {duration:reduced ? 0 : .26 + Math.min(1,Math.abs(change)) * .38, ease:[.22,.72,.18,1] as const};
}
