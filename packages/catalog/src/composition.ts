import { z } from "zod";
import { validPath } from "./portal.ts";

const line = (max: number) => z.string().min(1).max(max).regex(/^[^\r\n]+$/).regex(/\S/);
const id = z.string().regex(/^[A-Za-z][\w-]{0,23}$/);
const color = z.string().regex(/^#(?:[a-f\d]{3}|[a-f\d]{6})$/i);
const offset = z.number().min(-200).max(200);
const percent = z.number().min(0).max(100);
const pose = z.tuple([offset, offset, z.number().min(-1080).max(1080), z.number().min(0).max(400), percent]);
const layer = z.strictObject({
  path: z.string().max(1024).optional(),
  circle: z.tuple([offset, offset, z.number().positive().max(200)]).optional(),
  fill: color.optional(), fadeTo: color.optional(), stroke: color.optional(),
  width: z.number().positive().max(16).optional(), draw: z.boolean().optional(),
  // Intermediate poses on arrival and persistent destinations for each view.
  frames: z.array(pose).min(1).max(8).optional(),
  poses: z.array(pose).min(1).max(8).optional(),
});
const part = z.strictObject({
  id, parent: id.optional(), after: id.optional(),
  kind: z.enum(["row", "stack", "heading", "label", "body", "value", "meter", "art"]),
  text: z.union([line(320), z.array(line(320)).min(1).max(8)]).optional(),
  level: z.union([percent, z.array(percent).min(1).max(8)]).optional(),
  layers: z.array(layer).min(1).max(32).optional(),
  surface: z.enum(["plain", "tint", "solid", "line"]).optional(),
  accent: color.optional(),
});
export const compositionProps = z.strictObject({
  title: line(80), background: color.optional(), accent: color.optional(),
  font: z.enum(["sans", "serif", "mono"]).optional(),
  views: z.array(line(32)).min(2).max(8).optional(),
  parts: z.array(part).min(1).max(40),
});
export type Composition = z.infer<typeof compositionProps>;
export type Part = Composition["parts"][number];
export type Layer = NonNullable<Part["layers"]>[number];
export const isGroup = (p: Part) => p.kind === "row" || p.kind === "stack";
export function valueAt<T>(value: T | T[], view: number): T {
  return Array.isArray(value) ? value[view] : value;
}
export function partText(p: Part, view: number) {
  const text = valueAt(p.text, view) ?? "";
  return p.level === undefined ? text : text + " · " + valueAt(p.level, view) + "%";
}
export function compositionRegions(c: Composition, band: "focus" | "field") {
  const title = {id:"title", role:"heading", text:c.title};
  if (band === "field") return [title];
  return [title, ...(c.views ?? [""]).flatMap((name, view) => [
    ...(name ? [{id:"view-"+view, role:"button", text:name}] : []),
    ...c.parts.filter(p => !isGroup(p)).map(p => ({
      id:"view-"+view+"-"+p.id, role:p.kind === "art" ? "img" : "paragraph", text:partText(p,view)
    })),
  ])];
}

function check(c: Composition) {
  const views = c.views?.length ?? 1;
  if (new TextEncoder().encode(JSON.stringify(c)).length > 24576) return "Keep the composition under 24 KiB.";
  if (c.views && new Set(c.views).size !== views) return "Use distinct view names.";
  const seen = new Map<string, Part>();
  let layers = 0;
  for (const p of c.parts) {
    const error = (why: string) => "Part " + p.id + " " + why;
    if (seen.has(p.id)) return error("needs a unique id.");
    if (p.parent && !["stack","row"].includes(seen.get(p.parent)?.kind ?? "")) return error("needs an earlier row or stack as parent.");
    if (p.after && !seen.has(p.after)) return error("must follow an earlier part.");
    seen.set(p.id,p);
    if (isGroup(p)) {
      if (p.text || p.layers || p.level !== undefined || !c.parts.some(child => child.parent === p.id))
        return error("must contain children and no text, layers or level.");
      continue;
    }
    if (!p.text) return error("needs text, including a description for art.");
    if ((p.kind === "meter") !== (p.level !== undefined)) return error("needs level only for a meter.");
    if ((p.kind === "art") !== !!p.layers) return error("needs layers only for art.");
    if ([p.text,p.level].some(v => Array.isArray(v) && v.length !== views))
      return error("needs one text or level per view, or a single shared value.");
    for (const l of p.layers ?? []) {
      if (++layers > 80) return "Use at most 80 layers in total.";
      if ((l.path !== undefined ? !!l.circle || !validPath(l.path) : !l.circle) ||
          (!l.fill && !l.stroke) || (l.fadeTo && !l.fill) || ((l.draw || l.width) && !l.stroke))
        return error("needs one path or circle per layer and a fill or stroke. Use draw and width with stroke, fadeTo with fill.");
      if (l.poses && l.poses.length !== views) return error("needs one destination pose per view.");
    }
  }
  if (c.views && !c.parts.some(p => [p.text,p.level,...(p.layers ?? []).map(l => l.poses)]
      .some(a => Array.isArray(a) && new Set(a.map(x => JSON.stringify(x))).size > 1)))
    return "Show a difference between views using text, level or poses.";
}

export function parseComposition(input: unknown) {
  const result = compositionProps.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    return {error:issue.path.join(".") + " " + issue.message};
  }
  const error = check(result.data);
  return error ? {error} : {data:result.data};
}
