import { z } from "zod";
import canonicalize from "canonicalize";

const id = z.string().regex(/^[a-z][a-z0-9-]{0,47}$/);
const keys = z.array(id).min(1).max(32).refine(ids => ids.length === new Set(ids).size);
const detail = z.strictObject({
  minWidth: z.int().min(120).max(2048),
  minHeight: z.int().min(60).max(2048),
  regions: keys,
});
const definition = z.strictObject({
  componentId: id,
  version: z.int().positive(),
  props: keys,
  focus: detail,
  field: detail,
  source: z.string().min(1).max(32768),
});
const description = z.array(z.strictObject({
  id, role: z.enum(["heading","paragraph","step"]),
  text: z.string().trim().min(1).max(1024),
})).min(1).max(32);

type Renderer = (source: string, props: Record<string,string>, band: "field" | "focus") => Promise<unknown>;
export type Artifact = z.infer<typeof definition> & { hash: string };

export async function identify(value: unknown) {
  const parsed = definition.parse(value);
  if (!parsed.field.regions.every(region => parsed.focus.regions.includes(region)) ||
      parsed.focus.minWidth < parsed.field.minWidth || parsed.focus.minHeight < parsed.field.minHeight) {
    throw new Error("Inconsistent detail levels");
  }
  const bytes = new TextEncoder().encode(canonicalize(parsed)!);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return { ...parsed, hash: Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, "0")).join("") };
}

export async function render(artifact: Artifact, props: unknown, band: "field" | "focus", run: Renderer) {
  const {hash, ...contents} = artifact;
  const current = await identify(contents);
  if (current.hash !== hash) throw new Error("Component hash mismatch");
  const input = z.record(id, z.string().max(2048)).parse(props);
  if (Object.keys(input).length !== current.props.length ||
      current.props.some(key => !Object.hasOwn(input, key))) throw new Error("Mismatched props");
  const output = description.parse(await run(current.source, input, band));
  const expected = current[band].regions;
  if (output.length !== expected.length || output.some((item, i) => item.id !== expected[i])) {
    throw new Error("Unexpected selectable regions");
  }
  return output;
}

export async function register(value: unknown, example: unknown, run: Renderer) {
  const artifact = await identify(value);
  for (const band of ["focus", "field"] as const) {
    const a = await render(artifact, example, band, run);
    const b = await render(artifact, example, band, run);
    if (canonicalize(a) !== canonicalize(b)) throw new Error("Unstable component output");
  }
  return artifact;
}
