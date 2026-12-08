import { Rectangle, removeOverlaps } from "webcola/dist/src/rectangle.js";
import type { Point, Rect } from "@ls/protocol";

export const margin = 12;
export const center = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const area = (r: Rect) => r.w * r.h;
export const inside = (r: Rect, s: Rect) =>
  r.x >= s.x && r.y >= s.y && r.x + r.w <= s.x + s.w && r.y + r.h <= s.y + s.h;

export function separated(a: Rect, b: Rect) {
  return a.x + a.w + margin <= b.x || b.x + b.w + margin <= a.x ||
    a.y + a.h + margin <= b.y || b.y + b.h + margin <= a.y;
}

// Sweep the clipped union so overlapping chrome is charged exactly once.
export function capacity(safe: Rect, exclusions: Rect[]) {
  const xs = [safe.x, safe.x + safe.w, ...exclusions.flatMap(r => [r.x, r.x + r.w])]
    .filter(x => x >= safe.x && x <= safe.x + safe.w).sort((a, b) => a - b);
  let usable = area(safe);
  for (let i = 1; i < xs.length; i++) {
    let y = safe.y;
    for (const r of exclusions.filter(r => r.x < xs[i] && r.x + r.w > xs[i-1]).sort((a,b) => a.y - b.y)) {
      const end = Math.min(safe.y + safe.h, r.y + r.h);
      usable -= (xs[i] - xs[i-1]) * Math.max(0, end - Math.max(r.y, y));
      y = Math.max(y, end);
    }
  }
  const bands = Math.max(0, Math.floor(usable * 0.45 * 0.85 / 160000));
  const focus = Math.min(bands, Math.max(2, Math.min(3, Math.floor(bands / 3) + 1)));
  return { bands, focus, fields: 4 * (bands - focus), budget: bands * 160000 };
}

// WebCola gives a soft separation proposal. Already placed nodes and chrome
// are immutable, so test that proposal and exact free edges against the originals.
export function fit(target: Point, w: number, h: number, safe: Rect, obstacles: Rect[],
  allowed: (r: Rect) => boolean): Rect | undefined {
  if (w > safe.w || h > safe.h) return;
  const x = target.x - w/2, y = target.y - h/2;
  const initial = { x, y, w, h };
  const boxes = [initial, ...obstacles].map(r =>
    new Rectangle(r.x, r.x + r.w, r.y, r.y + r.h).inflate(margin/2));
  if (obstacles.some(o => !separated(initial, o))) removeOverlaps(boxes);
  const xs = [x, boxes[0].cx() - w/2, safe.x, safe.x + safe.w - w];
  const ys = [y, boxes[0].cy() - h/2, safe.y, safe.y + safe.h - h];
  for (const o of obstacles) {
    xs.push(o.x - margin - w, o.x + o.w + margin);
    ys.push(o.y - margin - h, o.y + o.h + margin);
  }
  let best: Rect | undefined;
  let cost = Infinity;
  for (const left of xs) for (const top of ys) {
    const r = { x: Math.round(left), y: Math.round(top), w, h };
    const score = distance(center(r), target);
    if (score < cost && inside(r, safe) && allowed(r) && obstacles.every(o => separated(r, o))) {
      best = r;
      cost = score;
    }
  }
  return best;
}
