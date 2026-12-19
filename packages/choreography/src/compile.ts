import type { Band, Rect, SolveRequest } from "@ls/protocol";
import { compileComposition } from "./composition.ts";
import { routeChanges } from "./clearance.ts";
import {compileMechanism,type Drawing} from "./mechanism.ts";

export interface Item {
  id: string;
  text: string;
  kind?: string;
  mermaid?: {title:string;code:string};
  figure?: Drawing;
  composition?: {parts:Parameters<typeof compileComposition>[0]};
  story?: { relation: "sequence" | "cycle" | "compare"; stages: readonly unknown[] };
  contentVersion?: string;
  headingLevel?: number;
  causeOf?: string;
  band: Band;
  rect: Rect;
}

export type Pose = Rect & { opacity: number; contentMorph: number };
export type Velocity = Partial<Record<keyof Pose, number>>;
export interface Sample<T extends Item> { item: T; pose: Pose; velocity: Velocity; back?: T }
export type Mode = "live" | "restore" | "reconcile" | "step" | "scrub";

const limits = {
  materialize: [280, 700], advance: [220, 550], recede: [180, 450],
  regroup: [200, 500], morph: [300, 800], contract: [160, 380],
} as const;
const budgets = { live: 2400, restore: 1200, reconcile: 1500, step: Infinity, scrub: Infinity };
type Verb = keyof typeof limits;
export interface Track<T extends Item> {
  item: T;
  previous?: T;
  back?: T;
  verb: Verb | "hold";
  from: Pose;
  to: Pose;
  velocity: Velocity;
  start: number;
  duration: number;
  pulse: boolean;
  route?: Pose[];
  // Milliseconds relative to track start. No independent component clock.
  drawingMs?: number;
  composition?: ReturnType<typeof compileComposition>["tracks"];
  reveal?: { start:number; duration:number }[];
}

export interface Request<T extends Item> {
  stamp: SolveRequest["stamp"];
  sourceFrame: number;
  rendered: readonly Sample<T>[];
  next: readonly T[];
  viewport: { w: number; h: number };
  exclusions?: readonly Rect[];
  mode: Mode;
  reducedMotion: boolean;
  speed?: number;
  dwell?: "short" | "normal" | "long";
  /** Decayed exposure divided by the calibrated familiarity constant. */
  exposureRatio?: number;
}

function shrink(r: Rect): Rect {
  return { x: r.x + r.w * .04, y: r.y + r.h * .04, w: r.w * .92, h: r.h * .92 };
}

function outward(r: Rect, viewport: Request<Item>["viewport"]) {
  const to = shrink(r);
  const distances = [r.x + r.w, viewport.w - r.x, r.y + r.h, viewport.h - r.y];
  switch (distances.indexOf(Math.min(...distances))) {
    case 0: to.x = -to.w; break;
    case 1: to.x = viewport.w; break;
    case 2: to.y = -to.h; break;
    default: to.y = viewport.h;
  }
  return to;
}

function changed(a: string, b: string) {
  let i = 0, j = 0;
  const n = Math.min(a.length, b.length);
  while (i < n && a[i] === b[i]) i++;
  while (i + j < n && a.at(-1-j) === b.at(-1-j)) j++;
  return Math.max(a.length, b.length) - i - j;
}

const sameContent = (a: Item, b: Item) => a.kind === b.kind && a.contentVersion === b.contentVersion &&
  a.text === b.text && a.headingLevel === b.headingLevel;
const byId = (a: Item, b: Item) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

// One view beat. The caller owns sampling, the clock and all presentation side effects.
export function compile<T extends Item>(req: Request<T>) {
  const { rendered, next, mode, reducedMotion, viewport, speed = 1, exposureRatio = 0 } = req;
  const diagonal = Math.hypot(viewport.w, viewport.h);
  if (!(speed > 0 && Number.isFinite(speed) && exposureRatio >= 0 && Number.isFinite(exposureRatio)
    && viewport.w > 0 && viewport.h > 0 && Number.isFinite(diagonal))) throw new Error("Invalid motion policy");
  const old = new Map(rendered.map(s => [s.item.id, s]));
  const goals = new Map(next.map(n => [n.id, n]));
  if (old.size !== rendered.length || goals.size !== next.length) throw new Error("Duplicate scene ID");
  const spare = rendered.filter(s => !goals.has(s.item.id)).sort((a,b) => byId(a.item,b.item));
  const tracks: Track<T>[] = [];
  const phi = mode === "step" || mode === "scrub" ? 1 : .35 + .65 * Math.exp(-exposureRatio);
  const dwell = { short: 0, normal: .5, long: 1 }[req.dwell ?? "normal"];

  function emit(item: T, verb: Track<T>["verb"], from: Pose, to: Pose, sample?: Sample<T>) {
    const previous = sample?.item;
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const delta = changed(previous?.text ?? "", verb === "contract" ? "" : item.text);
    const base = phi * (160 * Math.log1p(delta / 400) + 500 * Math.sqrt(distance / diagonal) + 400 * dwell);
    const [min, max] = verb === "hold" ? [0, 0] : limits[verb];
    let duration = Math.round(Math.min(max, Math.max(min, base)) / speed);
    if (!Number.isSafeInteger(duration)) throw new Error("Invalid motion duration");
    const story = item.story;
    const reveal = !reducedMotion && story && item.band==="focus" &&
      (verb==="materialize" || verb==="advance" || verb==="morph") &&
      mode!=="scrub" && mode!=="step" ? story.stages.map((_,index)=>{
        const simultaneous = story.relation === "compare";
        const pace = (mode==="restore" ? 0.66 : 1) * phi / speed;
        return {start:Math.round((110+(simultaneous ? 0 : 240*index))*pace),duration:Math.round(510*pace)};
      }) : undefined;
    const arrival = item.composition && item.band === "focus" && !reducedMotion && mode === "live" &&
      (verb === "materialize" || verb === "morph" || verb === "advance") ? compileComposition(item.composition.parts) : undefined;
    const drawingMs = arrival ? Math.round(arrival.duration * phi / speed) : !reducedMotion && (item.kind==="portal" || item.mermaid || item.figure) && mode!=="step" && mode!=="scrub" &&
      (verb==="materialize" || verb==="morph" || (previous && !sameContent(previous,item)))
      ? Math.round((mode==="restore" ? 640 : 940)*phi/speed) : 0;
    const pulse = reducedMotion && (verb === "advance" || verb === "recede");
    if (reducedMotion) {
      duration = Math.min(duration, 120);
      if (verb === "contract") to = { ...from, opacity: 0 };
      else from = { ...from, ...item.rect, y: item.rect.y + (verb === "materialize" ? 4 : 0) };
    }
    const back = sample?.back && previous?.band === item.band && sameContent(previous, item)
      ? sample.back : previous && (verb === "morph" || previous.band !== item.band) ? previous : undefined;
    tracks.push({ item, previous, ...(back && { back }), from, to, velocity: reducedMotion ? {} : sample?.velocity ?? {},
      start: 0, duration, verb, pulse, ...(drawingMs && {drawingMs}), ...(arrival && {composition:arrival.tracks}), ...(reveal && {reveal}) });
  }

  for (const item of [...next].sort(byId)) {
    const match = old.get(item.id) ?? spare.find(s => sameContent(s.item, item));
    const to = { ...item.rect, opacity: 1, contentMorph: Number(item.band === "focus") };
    if (!match) {
      const cause = mode !== "restore" && item.causeOf
        ? old.get(item.causeOf)?.pose ?? goals.get(item.causeOf)?.rect : undefined;
      // Let the new drawing travel out of its source without covering it.
      const r = cause && item.kind==="portal"
        ? {x:to.x+(cause.x-to.x)*.42,y:to.y+(cause.y-to.y)*.42,w:to.w*.72,h:to.h*.72}
        : cause ?? shrink(to);
      emit(item, "materialize", { x: r.x, y: r.y, w: r.w, h: r.h, opacity: 0, contentMorph: to.contentMorph }, to);
      continue;
    }
    if (match.item.id !== item.id) spare.splice(spare.indexOf(match), 1);
    const { pose, item: before } = match;
    const verb = before.band !== item.band ? (item.band === "focus" ? "advance" : "recede")
      : before.id !== item.id || !sameContent(before, item) ? "morph"
      : (Object.keys(to) as (keyof Pose)[]).some(k => pose[k] !== to[k]) ? "regroup" : "hold";
    // For a same-band replacement, the opposite endpoint represents the old prose face.
    const from = verb === "morph" ? { ...pose, contentMorph: 1 - to.contentMorph } : pose;
    emit(item, verb, from, to, match);
  }
  for (const s of spare) {
    emit(s.item, "contract", s.pose, { ...s.pose, ...outward(s.pose, viewport), opacity: 0 }, s);
  }

  const span = (t:Track<T>) => Math.max(t.duration, t.drawingMs ?? 0, ...(t.reveal?.map(r=>r.start+r.duration) ?? []));
  const byNode = new Map(tracks.map(t => [t.item.id, t]));
  const visiting = new Set<string>(), done = new Set<string>();
  function schedule(t: Track<T>) {
    if (done.has(t.item.id)) return;
    if (visiting.has(t.item.id)) throw new Error("Cyclic materialization");
    visiting.add(t.item.id);
    const parent = t.verb === "materialize" && t.item.causeOf && byNode.get(t.item.causeOf);
    if (parent && (mode !== "restore" || t.drawingMs) && parent.verb !== "contract") {
      schedule(parent);
      t.start = Math.max(t.start,parent.start + (t.drawingMs
        ? mode==="restore" ? 90 : Math.max(Math.round(parent.duration*.6),Math.round((parent.drawingMs ?? 0)*.34))
        : Math.round(span(parent) * .6)));
    }
    visiting.delete(t.item.id);
    done.add(t.item.id);
  }
  routeChanges(tracks,viewport,reducedMotion);
  tracks.forEach(schedule);
  // Independent movement is already parallel. Preserve the causal spine if it alone exceeds budget.
  const duration = Math.max(0, ...tracks.map(t => t.start + span(t)));
  const mechanism=mode==="scrub" || mode==="step" ? undefined : compileMechanism(next,{viewport,exclusions:req.exclusions});
  return { stamp: req.stamp, sourceFrame: req.sourceFrame, tracks, duration,
    ...(mechanism && {mechanism}),
    overBudget: duration > budgets[mode], reducedMotion, mode };
}
