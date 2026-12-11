import { auditContrast, describe } from "@ls/catalog";
import type { createCatalog } from "@ls/catalog";
import { compile } from "@ls/choreography";
import type { Item, Sample } from "@ls/choreography";
import { SceneError, sha256 } from "@ls/core";
import type { SceneState } from "@ls/core";
import { solve, validate } from "@ls/layout";
import type { SolveRequest } from "@ls/protocol";

type Catalog = Awaited<ReturnType<typeof createCatalog>>;
type Card = Item & { source: "Saved"; intentQ: number; intentAtMs: number };
export interface Display {
  w: number; h: number; boxW: number; boxH: number; bottom: number;
  generation: number; epoch: string; reducedMotion: boolean;
}
export interface View {
  display: Display;
  focusId?: string;
  sourceFrame: number;
  rendered: Sample<Card>[];
}

export async function verifyPlan(state: SceneState, catalog: Catalog, view: View,
  candidateId: string, generation: number, baseRev: number, opsHash: string, restore = false, localNote = false) {
  const { display, sourceFrame, rendered } = view;
  const { w, h, boxW, boxH, bottom, epoch, reducedMotion } = display;
  if (![w,h,boxW,boxH,bottom,display.generation,sourceFrame].every(n => Number.isSafeInteger(n) && n >= 0)
    || !boxW || !boxH || boxW > w || boxH + bottom >= h || !epoch || typeof reducedMotion !== "boolean"
    || (!restore && baseRev > 0 && (!sourceFrame || !rendered.length))) throw new SceneError("INVALID_VIEW");

  const { components: [prose], theme } = catalog.manifest();
  // This gate understands only the registered opaque prose bands. No implicit
  // evictions, unverified data components or unsupported compositing modes.
  if ((!restore && !localNote && state.nodes.size > 24) || !state.nodes.size) throw new SceneError("CAPACITY");
  const nodes = [...state.nodes.values()].sort((a,b) => b.lastSeq - a.lastSeq).slice(0,24);
  for (const n of nodes) {
    if (!catalog.accepts(n.component, n.props) ||
      await sha256({ component: n.component, props: n.props }) !== n.semanticContentHash)
      throw new SceneError("CONTENT_MISMATCH");
  }
  const focusId = restore && view.focusId !== undefined ? view.focusId : nodes[0].id;
  if (!nodes.some(n => n.id === focusId)) throw new SceneError("INVALID_VIEW");
  const stamp: SolveRequest["stamp"] = { version: 1, sessionId: state.sessionId, candidateId,
    baseRev, viewEpoch: epoch, displayGeneration: display.generation, layoutGeneration: generation };
  const q: SolveRequest = {
    stamp, solveId: generation, safe: { x: 18, y: 18, w: w-36, h: h-36 },
    exclusions: [{ x: Math.floor((w-boxW)/2), y: h-bottom-boxH, w: boxW, h: boxH }],
    activeMs: state.activeMs, focus: [{ id: focusId, omegaQ: 1000 }],
    links: nodes.flatMap(n => n.causeOf ? [[n.causeOf,n.id] as [string,string]] : []),
    nodes: nodes.map(({id,intentQ,intentAtMs}) => ({ id, intentQ, intentAtMs, prior: .5, touches: [],
      minSize: { focus: prose.lod.focus.minSize, field: prose.lod.field.minSize } })),
  };
  const result = solve(q);
  // A direct save can focus the new article on a crowded display. All older
  // notes remain in the log. Agent proposals still require full coverage.
  const compact = (restore && result.status === "infeasible") ||
    (localNote && (result.status !== "ok" || result.layout.length !== nodes.length));
  const reading = { x: 12, y: 12, w: w-24, h: h-boxH-bottom-36 };
  if (compact && (reading.w < prose.lod.focus.minSize.w || reading.h < prose.lod.focus.minSize.h))
    throw new SceneError("UNSAFE_LAYOUT");
  if (!compact && ((!restore && (result.status !== "ok" || result.layout.length !== nodes.length))
    || !validate(q, result.layout)))
    throw new SceneError("UNSAFE_LAYOUT");
  try { auditContrast(theme.color.text, theme.color.surface); }
  catch { throw new SceneError("LOW_CONTRAST"); }

  const layout = compact ? [{ id: focusId, band: "focus" as const, rect: reading }] : result.layout;
  const next: Card[] = layout.map(({ id, band, rect }) => {
    if (theme.band[band].opacity !== 1 || prose.lod[band].textMinPx * theme.band[band].textScale < 12)
      throw new SceneError("ILLEGIBLE");
    const n = state.nodes.get(id)!;
    const props = n.props as { text: string; headingLevel?: number };
    // Pin display boundaries alongside the content hash without duplicating the prose.
    let offset = 0;
    const visible = describe(props, band);
    const regions = describe(props, "focus").slice(0, visible.length).map((p, i) => {
      const start = props.text.indexOf(p.text, offset);
      if (start < 0) throw new SceneError("CONTENT_MISMATCH");
      offset = start + p.text.length;
      return { id: p.id, start, end: start + visible[i].text.length };
    });
    return { id, band, rect, contentVersion: n.semanticContentHash, regions, ...(compact && { compact }), source: "Saved", intentQ: n.intentQ, intentAtMs: n.intentAtMs,
      ...props, ...(n.causeOf && { causeOf: n.causeOf }) };
  });
  const plan = compile({ stamp, sourceFrame, rendered, next, viewport: { w,h },
    reducedMotion, mode: restore ? "restore" : "live" });
  const tracks = new Map(plan.tracks.map(t => [t.item.id,t]));
  const exits = plan.tracks.filter(t => t.verb === "contract");
  if (tracks.size !== plan.tracks.length || tracks.size !== next.length + exits.length ||
    exits.some(t => (!restore && !localNote) || !rendered.some(s => s.item.id === t.item.id) || t.to.opacity !== 0))
    throw new SceneError("COVERAGE");
  for (const goal of next) {
    const t = tracks.get(goal.id);
    const source = rendered.find(s => s.item.id === goal.id);
    if (!t || t.item.text !== goal.text || t.to.opacity !== 1 ||
      t.to.contentMorph !== Number(goal.band === "focus") ||
      ![t.start,t.duration,...Object.values(t.from),...Object.values(t.to)].every(Number.isFinite) ||
      (["x","y","w","h"] as const).some(k => t.to[k] !== goal.rect[k] ||
        (!reducedMotion && source && source.pose[k] !== t.from[k]))) throw new SceneError("COVERAGE");
    const parent = goal.causeOf && tracks.get(goal.causeOf);
    if (!restore && parent && t.verb === "materialize" && t.start < parent.start + Math.round(parent.duration * .6))
      throw new SceneError("CAUSAL_ORDER");
  }
  if (plan.overBudget) throw new SceneError("OVER_BUDGET");
  return { plan, proof: { version: 1, stamp, opsHash, revision: state.rev, componentHash: prose.hash,
    themeHash: theme.hash, viewHash: await sha256(view), planHash: await sha256(plan) } };
}
