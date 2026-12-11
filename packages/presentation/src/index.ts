import { createCatalog, describe } from "@ls/catalog";
import type { ComponentRef, Json, LayoutInputNode, Band, ProseContext } from "@ls/protocol";

type Catalog = Awaited<ReturnType<typeof createCatalog>>;
export interface Note {
  id: string;
  text: string;
  headingLevel?: number;
  source: "Sample" | "Local note" | "Saved";
  causeOf?: string;
  reference?: ProseContext;
  intentQ: number;
  intentAtMs: number;
}

export interface Projection {
  rev: number;
  previousRev?: number | null;
  activeMs: number;
  total: number;
  nodes: { id: string; component: ComponentRef; props: Json; causeOf?: string;
    intentQ: number; intentAtMs: number }[];
}

export function restore(projection: Projection, catalog: Catalog): Note[] {
  return projection.nodes.map(({id,component,props,causeOf,intentQ,intentAtMs}) => {
    const prose = catalog.accepts(component,props) ? props as { text: string; headingLevel?: number } :
      { text: "This saved component needs a different version of DyUI." };
    return { id, ...prose, causeOf, intentQ, intentAtMs, source: "Saved" };
  });
}

export function layoutNodes(notes: Note[], catalog: Catalog): LayoutInputNode[] {
  const { lod } = catalog.manifest().components[0];
  return notes.map(({ id, intentQ, intentAtMs }) => ({
    id, prior: 0.5, intentQ, intentAtMs, touches: [],
    minSize: { focus: lod.focus.minSize, field: lod.field.minSize },
  }));
}

export function paragraphs(note: Note, band: Band) {
  return describe(note, band);
}

export function sample(): Note[] {
  return [
    ["The blue hour", "Just after sunset, the sky can turn a deep, luminous blue while the first windows light up below.", "Photographers call this brief meeting of cool daylight and warm artificial light the blue hour."],
    ["Light in the atmosphere", "With the sun below the horizon, the upper atmosphere still catches its light.", "Ozone absorbs some of the warmer wavelengths on the long path through the atmosphere, deepening the blue."],
    ["A moving window", "The blue hour rarely lasts an hour. Its duration depends on how steeply the sun crosses the horizon.", "Closer to the equator, twilight tends to pass quickly. At higher latitudes it can linger."],
  ].map((parts,i) => ({ id: "sample-" + i, text: parts.join("\n\n"), headingLevel: 2, source: "Sample",
    intentQ: 600 - i * 150, intentAtMs: 0, causeOf: i ? "sample-0" : undefined }));
}
