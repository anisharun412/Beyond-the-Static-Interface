import canonicalize from "canonicalize";
import { z } from "zod";
import type { ComponentRef, Json } from "@ls/protocol";
import { describe, verify } from "./prose.ts";
export { describe, verify, paragraphRegions } from "./prose.ts";

const proseProps = z.strictObject({
  text: z.string().min(1).max(8192).regex(/\S/),
  headingLevel: z.int().min(1).max(6).optional(),
});

async function digest(definition: object, suffix = "") {
  const bytes = new TextEncoder().encode(canonicalize(definition)! + suffix);
  const result = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(result), n => n.toString(16).padStart(2, "0")).join("");
}

function luminance(hex: string) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error("Invalid RGB token");
  return [0.2126, 0.7152, 0.0722].reduce((sum, weight, index) => {
    const channel = parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255;
    return sum + weight * (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  }, 0);
}

export function auditContrast(text: string, surface: string) {
  const a = luminance(text), b = luminance(surface);
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  if (ratio < 4.5) throw new Error("Insufficient body text contrast");
  return Math.floor(ratio * 100) / 100;
}

const color = {
  surface: "#fafaf8", text: "#202420", "accent.1": "#146457", "accent.2": "#61429c",
  "accent.3": "#96521b", "accent.4": "#1a538f", edge: "#696f69", simulated: "#694096",
  unverified: "#955213", focusRing: "#125eaa",
};

function defaultTheme() {
  const ratio = auditContrast(color.text, color.surface);
  return {
    themeId: "dyui.default", version: 1, color,
    type: { family: "Segoe UI", scale: [14, 16, 20, 24], weight: { body: 400, heading: 600 } },
    space: [0, 4, 8, 12, 16, 24], radius: [0, 6, 12], border: [0, 1, 2],
    band: { focus: { opacity: 1, textScale: 1 }, field: { opacity: 1, textScale: 0.875 } },
    audit: { minContrast: ratio, report: [{ text: "text", surface: "surface", ratio }] },
  };
}

function definition(buildDigest: string) {
  if (!/^[0-9a-f]{64}$/.test(buildDigest)) throw new Error("Missing native module digest");
  return {
    componentId: "prose", version: 1, kind: "prose" as const,
    displayName: "Prose", purpose: "Read text with an optional heading",
    propSchema: z.toJSONSchema(proseProps),
    lod: {
      focus: { minSize: { w: 240, h: 120 }, preferredSize: { w: 520, h: 360 }, maxAspect: 5, textMinPx: 16 },
      field: { minSize: { w: 160, h: 80 }, preferredSize: { w: 260, h: 140 }, maxAspect: 5, textMinPx: 14 },
    },
    subRegions: [{ id: "paragraphs", label: "Paragraphs", kind: "paragraph", rect: { fn: "paragraphRegions" } }],
    affordances: [], a11y: { role: "article", describe: "describe" },
    tokenPairs: [{ text: "text", surface: "surface" }], verify: "verify", reflowSensitive: true,
    implementation: { lane: "native", entry: "prose", buildDigest },
    authoredBy: { role: "human", at: Date.UTC(2026, 11, 7) },
  };
}

// Only code-owned definitions enter this registry. Neither the WebView nor a
// proposed scene can register a schema, supply code or override an identity.
export async function createCatalog(buildDigest: string) {
  const prose = definition(buildDigest);
  const theme = defaultTheme();
  for (const lod of ["focus", "field"] as const) {
    const { minSize, preferredSize } = prose.lod[lod];
    const sample = { text: "Heading\n\nFirst paragraph\n\nSecond paragraph", headingLevel: 2 };
    const nodes = describe(sample, lod);
    if (minSize.w > preferredSize.w || minSize.h > preferredSize.h ||
        !nodes.length || !verify(sample, lod, nodes)) throw new Error("Invalid native component");
  }
  const hash = await digest(prose, buildDigest);
  const ref: ComponentRef = Object.freeze({ kind: prose.kind, componentId: prose.componentId, version: prose.version, hash });
  const seed = { components: [{ ...prose, hash }], theme: { ...theme, hash: await digest(theme) } };
  return {
    ref,
    manifest: () => structuredClone(seed),
    accepts(identity: ComponentRef, props: Json) {
      return identity.componentId === ref.componentId && identity.kind === ref.kind &&
        identity.version === ref.version && identity.hash === hash && proseProps.safeParse(props).success;
    },
  };
}
