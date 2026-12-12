import type { Content, createCatalog } from "@ls/catalog";
import type { ComponentRef, Json, LayoutInputNode, RegionContext } from "@ls/protocol";

type Catalog = Awaited<ReturnType<typeof createCatalog>>;
export type SceneItem = Content & {
  id: string;
  source: "Sample" | "Preview" | "Saved";
  anchor?: { x: number; y: number };
  neighbours?: string[];
  causeOf?: string;
  reference?: RegionContext;
  intentQ: number;
  intentAtMs: number;
}

export interface ExplanationPlayback {
  finished:boolean;
  turn:string;
  beats: {ordinal:number;revision:number;save:number}[];
  held:number|null;
  focus:string|null;
    selection?: Pick<RegionContext,"nodeId"|"regionId"|"contentVersion"|"excerpt"> | null;
}
export interface Projection {
  playback?:ExplanationPlayback|null;
  sessionId?: string;
  viewId?: string;
  focusId?:string;
  draft?: string;
  mode?: "prompt" | "text" | "flow";
  rev: number;
  saveCount: number;
  activeMs: number;
  total: number;
  nodes: { id: string; component: ComponentRef; props: Json; causeOf?: string;reference?:RegionContext;
    intentQ: number; intentAtMs: number }[];
}

export function restore(projection: Projection, catalog: Catalog): SceneItem[] {
  return projection.nodes.map(({id,component,props,causeOf,intentQ,intentAtMs,reference}) => {
    const content = catalog.resolve(component, props) ??
      { kind: "prose" as const, text: "This saved component needs a different version of DyUI." };
    return { id, ...content, causeOf, intentQ, intentAtMs, ...(reference && {reference}), source: "Saved" };
  });
}

export function layoutNodes(items: SceneItem[], catalog: Catalog): LayoutInputNode[] {
  return items.map(({ id, kind, intentQ, intentAtMs }) => {
    const lod = catalog.lod(kind);
    return { id, prior: 0.5, intentQ, intentAtMs, touches: [],
      minSize: { focus: lod.focus.minSize, field: lod.field.minSize } };
  });
}

export function sample(catalog: Catalog): SceneItem[] {
  const flow = catalog.resolve(catalog.refFor("diagram"), { steps: ["Sunset", "Blue hour", "Nightfall"] })!;
  const items: Content[] = [
    { kind: "prose", headingLevel: 2, text: "The blue hour\n\nJust after sunset, the sky can turn a deep, luminous blue while the first windows light up below.\n\nPhotographers call this brief meeting of cool daylight and warm artificial light the blue hour." },
    flow,
    { kind: "prose", headingLevel: 2, text: "A moving window\n\nThe blue hour rarely lasts an hour. Its duration depends on how steeply the sun crosses the horizon.\n\nCloser to the equator, twilight tends to pass quickly. At higher latitudes it can linger." },
  ];
  return items.map((content,i) => ({ id: "sample-" + i, ...content, source: "Sample",
    intentQ: 600 - i * 150, intentAtMs: 0, causeOf: i ? "sample-0" : undefined }));
}
