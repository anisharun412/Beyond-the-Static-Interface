import { auditContrast, regionRanges, storySize } from "@ls/catalog";
import type { Content, createCatalog } from "@ls/catalog";
import { compile } from "@ls/choreography";
import type { Item, Sample } from "@ls/choreography";
import { SceneError, sha256 } from "@ls/core";
import type { SceneState } from "@ls/core";
import { solve, validate } from "@ls/layout";
import type { SolveRequest } from "@ls/protocol";

// Derive the layout from committed geometry. The provider cannot set a
// window rectangle. Measure the full run so stepping never moves the cards.
function modelView(content:Content){
  if(content.kind!=="diagram" || !content.stage?.studio)return;
  const {frames}=content.stage.studio;
  if(!frames.every(f=>f.some(m=>m[0]==="text" && m[1].startsWith("v-"))))return;
  if(frames.every(f=>f.some(m=>m[1]==="sample0") && f.some(m=>m[1]==="axis0")))return "history";
  const extents=new Map<string,[number,number]>();
  for(const frame of frames)for(const m of frame){
    if(!m[1].startsWith("art-") || m[0]==="path" || m[0]==="text")continue;
    const [lo,hi]=extents.get(m[1])??[m[2],m[2]];
    extents.set(m[1],[Math.min(lo,m[2]),Math.max(hi,m[2])]);
  }
  if(extents.size)return [...extents.values()].some(([lo,hi])=>hi-lo>=144)?"travel":"subject";
}

type Catalog = Awaited<ReturnType<typeof createCatalog>>;
type Card = Item & Content & { source: "Saved"; intentQ: number; intentAtMs: number };
export interface Display {
  w: number; h: number; boxW: number; boxH: number; bottom: number;
  generation: number; epoch: string; reducedMotion: boolean;
}
export interface View {
  display: Display;
  focusId?: string;
  exposures?: Record<string, number>;
  attention?: {now:number;hits:readonly [string,number][]};
  sourceFrame: number;
  rendered: Sample<Card>[];
}

export async function verifyPlan(state: SceneState, catalog: Catalog, view: View,
  candidateId: string, generation: number, baseRev: number, opsHash: string, restore = false, localSave = false) {
  const { display, sourceFrame, rendered } = view;
  const { w, h, boxW, boxH, bottom, epoch, reducedMotion } = display;
  if (![w,h,boxW,boxH,bottom,display.generation,sourceFrame].every(n => Number.isSafeInteger(n) && n >= 0)
    || !boxW || !boxH || boxW > w || boxH + bottom >= h || !epoch || typeof reducedMotion !== "boolean"
    || (!restore && baseRev > 0 && (!sourceFrame || !rendered.length))) throw new SceneError("INVALID_VIEW");

  const { theme } = catalog.manifest();
  const contents = new Map<string, Content>();
  const live = [...state.nodes.values()].filter(node => node.state === "live");
  if (!live.length) throw new SceneError("CAPACITY");
  const primary = (restore && view.focusId) || state.focusId;
  const required = new Set([primary, state.comparison, ...live.filter(n => n.pinned).map(n => n.id)]);
  const nodes = live.sort((a,b) => Number(required.has(b.id)) - Number(required.has(a.id)) ||
    b.lastSeq - a.lastSeq).slice(0,24);
  for (const n of nodes) {
    const content = catalog.resolve(n.component, n.props);
    if (!content ||
      await sha256({ component: n.component, props: n.props }) !== n.semanticContentHash)
      throw new SceneError("CONTENT_MISMATCH");
    if(content.kind==="diagram" && content.figure &&
        await sha256(content.figure.design)!==content.figure.designHash)
      throw new SceneError("FIGURE_HASH_MISMATCH");
    contents.set(n.id, content);
  }
  const focusId = restore && view.focusId !== undefined ? view.focusId :
    nodes.find(node=>node.id===state.focusId)?.id ?? nodes[0].id;
  if (!nodes.some(n => n.id === focusId)) throw new SceneError("INVALID_VIEW");
  const foci = [...new Set([focusId, ...nodes.filter(n => n.pinned || n.id === state.comparison).map(n => n.id)])];
  // Keep two simultaneous, causally linked views visible. A user-selected
  // comparison or pin takes priority. A follow-up from a later turn is separate.
  if(foci.length===1 && !state.comparison){
    const first=nodes.find(n=>n.id===focusId)!;
    const peer=nodes.find(n=>
      (n.causeOf===focusId || first.causeOf===n.id) &&
      Math.abs(n.bornSeq-first.bornSeq)===1 && !first.reference && !n.reference &&
      [...state.aliases.values()].some(scope=>{
        if(first.component.componentId==="studio" && n.component.componentId==="studio"){
          const ids=new Set(scope.values());
          return ids.has(n.id) && ids.has(first.id);
        }
        const [lesson,trace]=n.causeOf===focusId?[first,n]:[n,first];
        if(lesson.component.componentId==="performance" && trace.component.componentId==="performance" &&
            scope.get("lesson")===lesson.id && scope.get("alternative")===trace.id){
          const a=contents.get(lesson.id),b=contents.get(trace.id);
          if(a?.kind!=="diagram" || b?.kind!=="diagram")return false;
          const left=a.stage,right=b.stage;
          return left?.structure==="comparison" && right?.structure==="comparison" &&
            left.cues.length===right.cues.length && left.actors.length===right.actors.length &&
            left.actors.every((p,i)=>p.id===right.actors[i].id && p.label===right.actors[i].label);
        }
        if(lesson.component.componentId!=="performance" || trace.component.componentId!=="execution-trace" ||
          scope.get("lesson")!==lesson.id || scope.get("trace")!==trace.id)return false;
        const a=contents.get(lesson.id), b=contents.get(trace.id);
        if(a?.kind!=="diagram" || b?.kind!=="diagram" || !a.stage || !b.stage)return false;
        const other=b.stage.cues;
        return a.stage.cues.length===other.length && a.stage.cues.every((cue,i)=>cue.caption===other[i].caption);
      }));
    if(peer)foci.push(peer.id);
  }
  const stamp: SolveRequest["stamp"] = { version: 1, sessionId: state.sessionId, candidateId,
    baseRev, viewEpoch: epoch, displayGeneration: display.generation, layoutGeneration: generation };
  const q: SolveRequest = {
    stamp, solveId: generation, safe: { x: 18, y: 18, w: w-36, h: h-36 },
    exclusions: [{ x: Math.floor((w-boxW)/2), y: h-bottom-boxH, w: boxW, h: boxH }],
    activeMs: Math.max(state.activeMs,view.attention?.now ?? 0), focus: foci.map((id, index) => ({ id, omegaQ: index ? 850 : 1000 })),
    previous: Object.fromEntries(rendered.map(({item}) => [item.id, item.rect])),
    links: nodes.flatMap(n => [...(n.causeOf?[n.causeOf]:[]),...(n.links??[]).map(link=>link.source)]
      .map(source=>[source,n.id] as [string,string])),
    nodes: nodes.map(({id,intentQ,intentAtMs,pinned,bearing,touches}) => {
      const content = contents.get(id)!;
      const lod = catalog.lod(content.kind);
      const hit = view.attention?.hits.find(([target])=>target===id);
      const density = Math.min(1, Math.log1p(content.text.length)/Math.log(801));
      const prior = (content.kind==="prose" ? .26 : .36) + density*.3;
      return { id, intentQ, intentAtMs,
        modelView:modelView(content),
        ...(content.kind==="diagram" && (content.mermaid || content.stage || content.composition || content.figure) && {diagram:true}),
        ...(content.kind === "portal" && {visual:true}),
        ...(content.kind === "diagram" && content.story && {preferredFocus:storySize}),
        ...(pinned && { pin: { minLOD: "focus" as const, salienceFloorQ: 700, maxRadiusQ: 1000 } }),
        ...(bearing !== undefined && { bearing: bearing * Math.PI / 180 }), prior,
        touches: hit ? [...touches,{atActiveMs:hit[1],weightQ:1000}] : touches,
        minSize: { focus: lod.focus.minSize, field: lod.field.minSize } };
    }),
  };
  const result = solve(q);
  // A direct save can focus the new item on a crowded display. All older
  // items remain in the log. Agent proposals still require full coverage.
  if (!restore && foci.length > 1 && result.status === "infeasible") throw new SceneError("CAPACITY");
  const compact = (restore || localSave) && result.status === "infeasible";
  const reading = { x: 12, y: 12, w: w-24, h: h-boxH-bottom-36 };
  const minimum = catalog.lod(contents.get(focusId)!.kind).focus.minSize;
  if (compact && (reading.w < minimum.w || reading.h < minimum.h))
    throw new SceneError("UNSAFE_LAYOUT");
  if (!compact && ((!restore && !localSave && (result.status !== "ok" || result.layout.length !== nodes.length))
    || !validate(q, result.layout)))
    throw new SceneError("UNSAFE_LAYOUT");
  try { auditContrast(theme.color.text, theme.color.surface); }
  catch { throw new SceneError("LOW_CONTRAST"); }

  const layout = compact ? [{ id: focusId, band: "focus" as const, rect: reading }] : result.layout;
  const next: Card[] = layout.map(({ id, band, rect }) => {
    const props = contents.get(id)!;
    if (theme.band[band].opacity !== 1 || catalog.lod(props.kind)[band].textMinPx * theme.band[band].textScale < 12)
      throw new SceneError("ILLEGIBLE");
    const n = state.nodes.get(id)!;
    const regions = regionRanges(props, band);
    return { id, band, rect, component:n.component, contentVersion: n.semanticContentHash, regions, ...(compact && { compact }), source: "Saved", intentQ: n.intentQ, intentAtMs: n.intentAtMs,
      ...props, anchor: result.layout.find(position => position.id === id)?.anchor, neighbours: q.links.filter(pair => pair.includes(id)).map(pair => pair[0] === id ? pair[1] : pair[0]), ...(n.causeOf && { causeOf: n.causeOf }), ...(n.reference && {reference:n.reference}) };
  });
  const build = (exposureRatio: number) => compile({ stamp, sourceFrame, rendered, next, viewport: { w,h },
    exclusions:q.exclusions, exposureRatio, reducedMotion, mode: restore ? "restore" : "live" });
  const first = build(0);
  const byId = new Map(first.tracks.map(track => [track.item.id, track]));
  // Canonical parent paths encode causal shape without storing labels or IDs.
  const pattern = await sha256(first.tracks.map(track => {
    const path: string[] = [];
    let current: typeof track | undefined = track;
    while (current && path.length < first.tracks.length) {
      path.push(current.item.kind + "/" + current.verb);
      current = current.item.causeOf ? byId.get(current.item.causeOf) : undefined;
    }
    return path.join("<");
  }).sort());
  const exposure = restore ? 0 : view.exposures?.[pattern] ?? 0;
  const plan = { ...(exposure > 0 ? build(exposure / 4000) : first), pattern };
  const tracks = new Map(plan.tracks.map(t => [t.item.id,t]));
  const exits = plan.tracks.filter(t => t.verb === "contract");
  if (tracks.size !== plan.tracks.length || tracks.size !== next.length + exits.length ||
    exits.some(t => (!restore && !localSave) || !rendered.some(s => s.item.id === t.item.id) || t.to.opacity !== 0))
    throw new SceneError("COVERAGE");
  for (const goal of next) {
    const t = tracks.get(goal.id);
    const source = rendered.find(s => s.item.id === goal.id);
    if (!t || t.item.kind !== goal.kind || t.item.text !== goal.text || t.to.opacity !== 1 ||
      t.to.contentMorph !== Number(goal.band === "focus") ||
      ![t.start,t.duration,...Object.values(t.from),...Object.values(t.to)].every(Number.isFinite) ||
      (["x","y","w","h"] as const).some(k => t.to[k] !== goal.rect[k] ||
        (!reducedMotion && source && source.pose[k] !== t.from[k]))) throw new SceneError("COVERAGE");
    const parent = goal.causeOf && tracks.get(goal.causeOf);
    // A contracting parent already appeared in the witnessed frame. Only
    // parents participating in the new layout impose a timing dependency.
    if (!restore && parent && parent.verb !== "contract" && t.verb === "materialize" &&
        t.start < parent.start + Math.round(parent.duration * .6))
      throw new SceneError("CAUSAL_ORDER");
  }
  if (plan.overBudget) throw new SceneError("OVER_BUDGET");
  return { plan, proof: { version: 2, stamp, opsHash, revision: state.rev, catalogHash: catalog.hash,
    themeHash: theme.hash, viewHash: await sha256(view), planHash: await sha256(plan) } };
}
