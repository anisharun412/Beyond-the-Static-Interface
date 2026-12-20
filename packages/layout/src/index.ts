import type { Band, LayoutInputNode, Placement, Point, Rect, SolveRequest, SolveResult } from "@ls/protocol";
import { area, capacity, center, distance, fit, inside, separated } from "./geometry.ts";
export { capacity } from "./geometry.ts";

const minimum = { focus: 160000, field: 40000 };
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

export function salience(node: LayoutInputNode, activeMs: number, proximity: number) {
  const decay = (at: number, halfLife: number) => 2 ** (-Math.max(0, activeMs - at) / halfLife);
  const attention = node.touches.reduce((sum, t) =>
    sum + t.weightQ / 1000 * decay(t.atActiveMs, 90000), 0);
  const intent = node.intentQ / 1000 * decay(node.intentAtMs, 180000);
  const value = 0.25 * node.prior + 0.35 * proximity +
    0.2 * Math.max(attention, node.pin ? 0.5 : 0) + 0.2 * intent;
  return Math.max((node.pin?.salienceFloorQ ?? 0) / 1000, 1 / (1 + Math.exp(-6 * (value - 0.5))));
}

function paths(q: SolveRequest) {
  const graph = new Map(q.nodes.map(n => [n.id, new Set<string>()]));
  for (const [a, b] of q.links) {
    graph.get(a)?.add(b);
    graph.get(b)?.add(a);
  }
  return q.focus.slice().sort((a,b) => compare(a.id,b.id)).map(({ id, omegaQ }) => {
    const hops = new Map([[id, 0]]);
    for (const [current, depth] of hops) {
      for (const other of graph.get(current) ?? []) {
        if (graph.has(other) && !hops.has(other)) hops.set(other, depth + 1);
      }
    }
    return { id, weight: omegaQ / 1000, hops };
  });
}

// Log weights prevent distant but reachable foci disappearing through underflow.
// The two length scales are provisional, in graph hops.
export function anchorFor(id: string, foci: ReturnType<typeof paths>, positions: Map<string, Point>,
  fallback: Point, sigma = 1, scale = 3): Point {
  if (![sigma, scale].every(v => Number.isFinite(v) && v > 0)) throw new RangeError("Invalid length scale");
  if (!foci.length) return fallback;
  const local = foci.filter(f => f.hops.has(id));
  const pairs = local.flatMap((a, i) => local.slice(i+1).map(b => a.hops.get(b.id)!));
  const mean = pairs.reduce((a,b) => a+b,0) / Math.max(1, pairs.length);
  const temperature = Math.max(1e-6, Math.exp(-mean / scale));
  const reachable = local.some(f => f.weight > 0);
  const source = reachable ? local : foci;
  const positive = source.some(f => f.weight > 0);
  const logs = source.map(f => Math.log(positive ? f.weight : 1) -
    (reachable ? f.hops.get(id)! / (sigma * temperature) : 0));
  const largest = Math.max(...logs);
  let x = 0, y = 0, total = 0;
  source.forEach((f, i) => {
    const weight = Math.exp(logs[i] - largest);
    const p = positions.get(f.id)!;
    x += p.x * weight;
    y += p.y * weight;
    total += weight;
  });
  return { x: x / total, y: y / total };
}

function validRect(r: Rect) {
  return [r.x, r.y, r.w, r.h].every(Number.isFinite) && r.w > 0 && r.h > 0;
}

// Split the largest unoccupied arc around this anchor. Keep locked compass
// directions in the same list and choose the smaller bearing on equal gaps.
function freeBearing(occupied: number[]) {
  if (!occupied.length) return 0;
  const turn = 2 * Math.PI;
  const angles = occupied.map(a => (a % turn + turn) % turn).sort((a,b) => a-b);
  let best = 0, gap = -1;
  for (let i = 0; i < angles.length; i++) {
    const size = (angles[i+1] ?? angles[0] + turn) - angles[i];
    const theta = (angles[i] + size/2) % turn;
    if (size > gap + 1e-10 || (Math.abs(size-gap) < 1e-10 && theta < best)) {
      best = theta;
      gap = size;
    }
  }
  return best;
}

// Transparent drawings reserve their actual hit surfaces. A scene of prose
// or mixed cards still uses the reading-area budget and usual pin solver.
// Retain distinct packing strategies but score them from the same field.
function fieldScores(q:SolveRequest) {
  const foci=paths(q);
  return new Map(q.nodes.map(node=>[node.id,salience(node,q.activeMs,Math.max(0,
    ...foci.map(f=>f.weight*.6**(f.hops.get(node.id)??Infinity))))]));
}

function withinCell(q:SolveRequest,id:string,cell:Rect,w:number,h:number):Rect {
  const old=q.previous?.[id];
  const position=(start:number,space:number,prior:number)=>
    start+Math.max(0,Math.min(space,Math.round(.4*space+.2*(prior-start))));
  const origin=old && inside(old,q.safe) ? center(old) : center(cell);
  return {x:position(cell.x,cell.w-w,origin.x-w/2),y:position(cell.y,cell.h-h,origin.y-h/2),w,h};
}

function diagramField(q:SolveRequest) {
  return q.nodes.length<=6 && q.nodes.some(n=>n.diagram) &&
    q.nodes.every(n=>!n.pin && n.bearing===undefined);
}

// Give a long path the extra width it needs. Keep the companion near the
// artwork even when focus changes. Use ordinary packing if both cannot fit.
function modelLayout(q:SolveRequest,height:number,scores:Map<string,number>):Placement[]|undefined{
  if(q.nodes.length!==2 || q.focus.length!==2)return;
  const subject=q.nodes.find(n=>n.modelView==="subject" || n.modelView==="travel");
  const history=q.nodes.find(n=>n.modelView==="history");
  if(!subject || !history || !q.links.some(([a,b])=>a===subject.id && b===history.id))return;
  const {x,y,w}=q.safe,gap=16;
  const travel=subject.modelView==="travel";
  const placement=(n:LayoutInputNode,rect:Rect):Placement=>({
    id:n.id,band:"focus",rect,anchor:center(rect),salience:scores.get(n.id)!
  });
  const historyW=Math.max(492,Math.round((w-gap)*(travel ? .29 : .35)));
  const mainW=w-gap-historyW;
  const railH=Math.min(height,Math.ceil(historyW/2)+112);
  const mainH=Math.min(height,Math.ceil(mainW/2)+112);
  const beside=[
    placement(subject,{x,y:y+Math.floor((height-mainH)/2),w:mainW,h:mainH}),
    placement(history,{x:x+mainW+gap,y:y+Math.floor((height-railH)/2),w:historyW,h:railH})
  ];
  const lowerH=Math.max(336,Math.round((height-gap)*.38));
  const lowerW=Math.min(w,Math.max(492,2*(lowerH-84)));
  const above=[
    placement(subject,{x,y,w,h:height-gap-lowerH}),
    placement(history,{x:x+Math.floor((w-lowerW)/2),y:y+height-lowerH,w:lowerW,h:lowerH})
  ];
  const options=w<1100 || w<height*1.25?[above,beside]:[beside,above];
  return options.find(layout=>layout.every(p=>p.rect.w>=480 && p.rect.h>=320) && validate(q,layout));
}

// Reserve a legible primary panel and pack related drawings, text or other
// diagrams beside it. Portrait displays put the supporting views below.
function diagramLayout(q:SolveRequest):Placement[] | undefined {
  const scores=fieldScores(q);
  const {x,y,w,h}=q.safe;
  const height=Math.min(y+h,...q.exclusions.map(e=>e.y-12))-y;
  const composition=modelLayout(q,height,scores);
  if(composition)return composition;
  const focus=q.focus[0]?.id;
  const ordered=q.nodes.slice().sort((a,b)=>Number(b.id===focus)-Number(a.id===focus) || compare(a.id,b.id));
  const count=ordered.length-1;
  for (const wide of [w>=height,w<height]) {
    for (const cols of [1,2,3]) {
      const rows=Math.ceil(count/cols);
      const fraction=!count ? 1 : count===1 && ordered[1].diagram ? .55 : cols===1 ? .68 : .54;
      const mainW=wide ? Math.floor(w*fraction) : w;
      const mainH=wide ? height : Math.floor(height*fraction);
      const cellW=((wide ? w-mainW-16 : w)-(cols-1)*16)/cols;
      const cellH=((wide ? height : height-mainH-16)-(rows-1)*16)/Math.max(1,rows);
      if (count && cols>count) continue;
      const layout=ordered.map((node,i):Placement=>{
        const band=q.focus.some(f=>f.id===node.id)?"focus":"field";
        const cell=i===0 ? {x,y,w:mainW,h:mainH} : {
          x:x+(wide ? mainW+16 : 0)+Math.floor((i-1)%cols*(cellW+16)),
          y:y+(wide ? 0 : mainH+16)+Math.floor(Math.floor((i-1)/cols)*(cellH+16)),
          w:Math.floor(cellW),h:Math.floor(cellH)};
        const score=scores.get(node.id)!;
        const scale=band==="focus"?1:.8+.2*score;
        const min=node.minSize[band];
        const rect=withinCell(q,node.id,cell,
          Math.min(cell.w,Math.max(min.w,Math.round(cell.w*scale))),
          Math.min(cell.h,Math.max(min.h,Math.round(cell.h*scale))));
        return {id:node.id,band,rect,anchor:center(cell),salience:score};
      });
      if(validate(q,layout)) return layout;
    }
  }
}

function drawingField(q:SolveRequest) {
  return q.nodes.length>0 && q.nodes.length<=6 &&
    q.nodes.every(n=>n.visual && !n.pin && n.bearing===undefined);
}

function drawingLayout(q:SolveRequest): Placement[] | undefined {
  const scores=fieldScores(q);
  const ids = new Set(q.nodes.map(n=>n.id));
  const order:LayoutInputNode[] = [];
  while (ids.size) {
    const ready = q.nodes.filter(n=>ids.has(n.id) && !q.links.some(([a,b])=>b===n.id && ids.has(a)));
    // A relationship cycle has no start. Break ties by stable identity.
    const first = (ready.length ? ready : q.nodes.filter(n=>ids.has(n.id)))
      .sort((a,b)=>compare(a.id,b.id))[0];
    order.push(first);
    ids.delete(first.id);
  }
  const {x,y,w,h} = q.safe;
  const height = Math.min(y+h,...q.exclusions.map(e=>e.y-12))-y;
  const n = order.length;
  const choices: {score:number;layout:Placement[]}[] = [];
  for (let cols=1;cols<=Math.min(n,4);cols++) {
    const rows=Math.ceil(n/cols), cw=w/cols, ch=height/rows;
    const side=Math.min(cw-16,ch-16,540);
    if (side<128) continue;
    const layout=order.map((node,i):Placement=>{
      const row=Math.floor(i/cols), count=Math.min(cols,n-row*cols);
      const col=row%2 ? count-1-i%cols : i%cols;
      const focused=q.focus.some(f=>f.id===node.id);
      const band=focused?"focus":"field";
      const min=node.minSize[band];
      const score=scores.get(node.id)!;
      const scale=focused ? 1 : .76+.22*score;
      const width=Math.max(min.w,Math.floor(side*scale));
      const depth=Math.max(min.h,Math.floor(side*scale));
      const cx=x+w*(col+.5)/count;
      const cy=y+ch*(row+.5)+(rows===1 && n>1 ? (focused ? -.10 : .06)*(ch-side) : 0);
      const span=Math.max(width,depth,Math.floor(side));
      const cell={x:Math.round(cx-span/2),y:Math.round(cy-span/2),w:span,h:span};
      const rect=withinCell(q,node.id,cell,width,depth);
      return {id:node.id,rect,anchor:center(cell),band,salience:score};
    });
    if (validate(q,layout)) choices.push({score:side*(.9+.1*n/(rows*cols)),layout});
  }
  return choices.sort((a,b)=>b.score-a.score)[0]?.layout;
}

export function validate(q: SolveRequest, layout: Placement[]) {
  const nodes = new Map(q.nodes.map(n => [n.id,n]));
  const ids = new Set(layout.map(p => p.id));
  const focuses = new Set(q.focus.map(f => f.id));
  const cap = capacity(q.safe,q.exclusions);
  const drawings = drawingField(q) || diagramField(q);
  const diag = Math.hypot(q.safe.w,q.safe.h);
  const positions = new Map(layout.map(p => [p.id,center(p.rect)]));
  if (focuses.size > (drawings ? 3 : cap.focus) || layout.length !== ids.size ||
      q.nodes.some(n => (n.pin || focuses.has(n.id)) && !ids.has(n.id)) ||
      layout.reduce((s,p) => s + area(p.rect),0) > (drawings ? area(q.safe) : cap.budget)) return false;
  const foci = paths(q);
  return layout.every(({id,rect,band,salience},i) => {
    const node = nodes.get(id);
    if (!node || !validRect(rect) || !inside(rect,q.safe) || !Number.isFinite(salience) ||
        band !== (focuses.has(id) ? "focus" : "field")) return false;
    const min = node.minSize[band];
    if (node.pin) {
      if ((node.pin.minLOD === "focus" && band !== "focus") || salience < node.pin.salienceFloorQ/1000) return false;
      const anchor = anchorFor(id, foci, positions, center(q.safe));
      if (distance(center(rect), anchor) > diag * node.pin.maxRadiusQ/1000) return false;
    }
    return rect.w >= min.w && rect.h >= min.h && ((drawings && (node.visual || node.diagram)) || area(rect) >= minimum[band]) &&
      q.exclusions.every(o => separated(rect,o)) && layout.slice(0,i).every(p => separated(rect,p.rect));
  });
}

export function solve(q: SolveRequest): SolveResult {
  const { safe, stamp, solveId } = q;
  const fail = (diagnostic: SolveResult["diagnostic"]): SolveResult =>
    ({ stamp, solveId, status: "infeasible", diagnostic, budget: 0, layout: [], evictions: [] });
  const ids = new Set(q.nodes.map(n => n.id));
  if (!validRect(safe) || !q.exclusions.every(validRect) || q.exclusions.length > 16 ||
      ids.size !== q.nodes.length || ids.size > 500 || q.links.length > 4096 ||
      !Number.isFinite(q.activeMs) || new Set(q.focus.map(f => f.id)).size !== q.focus.length ||
      q.focus.some(f => !ids.has(f.id) || !(f.omegaQ >= 0 && f.omegaQ <= 1000))) return fail("invalid");
  if (q.focus.length > 3) return fail("capacity.focus");
  if (diagramField(q)) {
    const layout=diagramLayout(q);
    if(layout) return {stamp,solveId,layout,budget:area(safe),evictions:[],status:"ok"};
  }
  if (drawingField(q)) {
    const layout = drawingLayout(q);
    if (layout) return { stamp,solveId,layout,budget:area(safe),evictions:[],status:"ok" };
  }
  const cap = capacity(safe, q.exclusions);
  const foci = paths(q);
  const strengths = new Map(foci.map(f => [f.id,f.weight]));
  if (q.nodes.some(n => n.pin?.minLOD === "focus" && !strengths.has(n.id))) return fail("capacity.pinSaturation");
  if (foci.length > cap.focus) return fail("capacity.focus");
  const ranked = q.nodes.map(n => {
    const band: Band = strengths.has(n.id) ? "focus" : "field";
    const proximity = Math.max(0,...foci.map(f => f.weight * 0.6 ** (f.hops.get(n.id) ?? Infinity)));
    const score = salience(n, q.activeMs, proximity);
    return { n, band, score, weight: score ** 1.25, min: n.minSize[band] };
  }).sort((a,b) => Number(!!b.n.pin) - Number(!!a.n.pin) ||
    Number(b.band === "focus") - Number(a.band === "focus") || b.score - a.score || compare(a.n.id,b.n.id));
  const chosen: typeof ranked = [];
  let remaining = cap.budget;
  for (const item of ranked) {
    const { min, band, score, n } = item;
    if (n.preferredFocus && ![n.preferredFocus.w,n.preferredFocus.h].every(v=>Number.isSafeInteger(v) && v>0 && v<=8192)) return fail("invalid");
    if (![min.w,min.h,score].every(x => Number.isFinite(x) && x > 0)) return fail("invalid");
    const cost = Math.max(minimum[band], min.w * min.h);
    if (cost <= remaining) { chosen.push(item); remaining -= cost; }
    else if (n.pin) return fail("capacity.pinSaturation");
    else if (band === "focus") return fail("capacity.focus");
  }
  const mid = center(safe), diag = Math.hypot(safe.w,safe.h);
  const weight = chosen.reduce((s,v) => s + v.weight,0);
  const order = chosen.slice().sort((a,b) => Number(b.band === "focus") - Number(a.band === "focus") ||
    (strengths.get(b.n.id) ?? 0) - (strengths.get(a.n.id) ?? 0) ||
    Number(!!b.n.pin) - Number(!!a.n.pin) || compare(a.n.id,b.n.id));

  // Retry with smaller targets before suggesting the lowest-ranked Field eviction.
  for (let pass = 0; pass < 2; pass++) {
    const layout: Placement[] = [];
    const positions = new Map<string, Point>();
    const obstacles = [...q.exclusions];
    const bearings = new Map<string, number[]>();
    let failedPin = false;
    for (const { n, band, score, min, weight: share } of order) {
      const focused = band === "focus";
      const anchor = focused ? { x: mid.x, y: safe.y + 0.44 * safe.h } :
        anchorFor(n.id, foci, positions, mid);
      const key = anchor.x.toFixed(4) + "," + anchor.y.toFixed(4);
      const occupied = bearings.get(key) ?? [];
      const angle = n.bearing ?? freeBearing(occupied);
      const radius = Math.min(0.38 * (1-score) ** 1.2, (n.pin?.maxRadiusQ ?? 1000)/1000) * diag;
      const target = focused ? { x: anchor.x + (positions.size ? (positions.size === 1 ? 1 : -1) * safe.w * 0.27 : 0),
        y: anchor.y } : { x: anchor.x + radius*Math.cos(angle), y: anchor.y + radius*Math.sin(angle) };
      const prev = q.previous?.[n.id];
      if (prev && inside(prev,safe)) {
        const p = center(prev);
        target.x = 0.8*target.x + 0.2*p.x;
        target.y = 0.8*target.y + 0.2*p.y;
      }
      const floor = Math.max(minimum[band], min.w * min.h);
      const preferred = focused && !pass ? n.preferredFocus : undefined;
      const extra = preferred ? Math.max(0, preferred.w * preferred.h - floor) : focused ? 60000 : 14000;
      const limit = floor + (pass ? 0 : Math.min(extra, Math.floor(remaining * share / weight)));
      let rect: Rect | undefined;
      for (const width of [...(preferred ? [Math.floor(Math.sqrt(limit * preferred.w / preferred.h))] : []), Math.floor(Math.sqrt(limit * 1.5625)), Math.sqrt(floor), safe.w, min.w,
        ...obstacles.flatMap(r => [r.x-safe.x-12, safe.x+safe.w-r.x-r.w-12])]) {
        const w = Math.min(Math.floor(safe.w),Math.max(min.w,Math.floor(width)));
        const h = Math.max(min.h, Math.floor(limit/w), Math.ceil(floor/w));
        if (w*h > limit || w/h > 5 || h/w > 5) continue;
        rect = fit(target,w,h,safe,obstacles,r => !n.pin || focused || distance(center(r),anchor) <= diag*n.pin.maxRadiusQ/1000);
        if (rect) break;
      }
      if (!rect) {
        failedPin ||= !!n.pin;
        if (focused || n.pin || !pass) break;
        continue;
      }
      positions.set(n.id,center(rect));
      if (!focused) bearings.set(key, [...occupied, angle]);
      obstacles.push(rect);
      layout.push({ id:n.id, rect, band, salience:score, anchor });
    }
    if ((!pass && layout.length !== order.length) || !validate(q,layout)) {
      if (pass) return fail(failedPin ? "capacity.pinSaturation" : "geometry");
      continue;
    }
    const evictions = ranked.filter(v => !positions.has(v.n.id)).map(v => ({id:v.n.id,reason:"capacity" as const}));
    return { stamp, solveId, layout, budget:cap.budget, evictions, status:evictions.length ? "degraded" : "ok" };
  }
  return fail("geometry");
}
