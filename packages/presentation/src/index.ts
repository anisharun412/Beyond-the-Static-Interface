import { storySize, type Content, type createCatalog } from "@ls/catalog";
import type { ComponentRef, Json, LayoutInputNode, RegionContext } from "@ls/protocol";

type Catalog = Awaited<ReturnType<typeof createCatalog>>;
export type SceneItem = Content & {
  id: string;
  source: "Sample" | "Preview" | "Saved";
  simulation?: boolean;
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
export type PlaybackSample={key:string;index:number;progress:number};
export type ExplorationLink={id:string;title:string;archived?:boolean;detail?:string;parentRevision?:number};
export interface Exploration {
  trail:ExplorationLink[];
  children:ExplorationLink[];
  focus?:string|null;
  selection?:RegionContext;
  sample?:PlaybackSample;
}
export interface Projection {
  exploration?:Exploration;
  playback?:ExplanationPlayback|null;
  sessionId?: string;
  viewId?: string;
  focusId?:string;
  draft?: string;
  workDraft?: string;
  mode?: "prompt" | "text" | "flow";
  rev: number;
  saveCount: number;
  activeMs: number;
  total: number;
  nodes: { id: string; component: ComponentRef; props: Json; causeOf?: string;reference?:RegionContext;simulation?:boolean;
    intentQ: number; intentAtMs: number }[];
}

export function restore(projection: Projection, catalog: Catalog): SceneItem[] {
  return projection.nodes.map(({id,component,props,causeOf,intentQ,intentAtMs,reference,simulation}) => {
    const content = catalog.resolve(component, props) ??
      { kind: "prose" as const, text: "This saved component needs a different version of DyUI." };
    return { id, ...content, causeOf, intentQ, intentAtMs, ...(reference && {reference}), ...(simulation!==undefined && {simulation}), source: "Saved" };
  });
}

export function layoutNodes(items: SceneItem[], catalog: Catalog): LayoutInputNode[] {
  return items.map(item => {
    const { id, kind, intentQ, intentAtMs } = item;
    const lod = catalog.lod(kind);
    return { id, ...(item.kind==="diagram" && (item.mermaid || item.stage || item.composition) && {diagram:true}), ...(kind==="portal" && {visual:true}), ...(item.kind==="diagram" && item.story && {preferredFocus:storySize}), prior: 0.5, intentQ, intentAtMs, touches: [],
      minSize: { focus: lod.focus.minSize, field: lod.field.minSize } };
  });
}

export function illustratedSample(catalog: Catalog): SceneItem[] {
  if (!catalog.storyRef) throw new Error("Missing illustrated component");
  const examples = [
    {title:"The journey of a raindrop",relation:"cycle",stages:[
      {symbol:"sun",label:"Evaporation",detail:"Sunlight warms water into vapor."},
      {symbol:"cloud",label:"Condensation",detail:"Cooling vapor forms tiny drops."},
      {symbol:"rain",label:"Precipitation",detail:"Heavy drops fall as rain."},
      {symbol:"water",label:"Collection",detail:"Rivers carry water to the sea."},
    ]},
    {title:"Where a build can break",relation:"sequence",stages:[
      {symbol:"branch",label:"Push a commit",detail:"The repository receives a change."},
      {symbol:"test",label:"Run tests",detail:"A job checks the new behavior."},
      {symbol:"error",label:"Report a failure",detail:"An assertion reveals a mismatch."},
    ]},
    {title:"Solar and wind power",relation:"compare",stages:[
      {symbol:"solar",label:"Solar panels",detail:"Solar cells turn light into electrical current."},
      {symbol:"turbine",label:"Wind turbines",detail:"Turning blades drive a generator."},
    ]},
  ];
  return examples.map((example,i)=>{
    const content = catalog.resolve(catalog.storyRef!, example);
    if (!content) throw new Error("Invalid illustrated sample");
    return {id:"illustrated-"+i, ...content, source:"Sample", intentQ:600-i*150, intentAtMs:0};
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
