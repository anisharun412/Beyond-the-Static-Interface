import { diagramError, diagramRegions, grammar, type Diagram } from "./mermaid.ts";
export { diagramError, diagramRegions, type Diagram };
import { figureProps, figureRegions, resolveFigure } from "./figure.ts";
import {assemblyProps,resolveAssembly,assemblyRegions,type Figure} from "./assembly.ts";
export type {Figure,Member} from "./assembly.ts";
export {partTree,assemblyRegions} from "./assembly.ts";
export { validFigurePath } from "./figure.ts";
import { performanceProps, resolvePerformance, performanceRegions, type Performance, type PerformanceCue } from "./performance.ts";
import { compositionProps, parseComposition, compositionRegions, type Composition } from "./composition.ts";
export {performanceProps,resolvePerformance,resolveCinema,type Cinema,type Performance};
export { parseComposition, compositionRegions, isGroup, partText, valueAt, type Composition, type Layer, type Part } from "./composition.ts";
import {studioProps,resolveStudio,studioRegions,preservesStudioIdentity,type Studio} from "./studio.ts";
export {checkStudio,prepareStudio,studioProps,type Studio,type Mark} from "./studio.ts";
import {traceProps,resolveTrace,traceRegions,type Trace} from "./trace.ts";
export type {Trace} from "./trace.ts";
import {cinemaProps,resolveCinema,type Cinema} from "./cinema.ts";
import { stageRegions, verifyStage } from "./stage.ts";
import { verifyPortal } from "./portal.ts";
export {cinemaIssue,cinemaParameters} from "./cinemaGuide.ts";
export { sampleLayer } from "./portal.ts";
import { describeStory, verifyStory, storySymbols, type Story } from "./story.ts";
export type { Story } from "./story.ts";
export const storySize = Object.freeze({w:960,h:500});
import { describeCsv, type CsvCardProps } from "./csv.ts";
import canonicalize from "canonicalize";
import { z } from "zod";
import type { ComponentRef, Json } from "@ls/protocol";
import { describeFlow, verifyFlow } from "./flow.ts";
import type { FlowProps } from "./flow.ts";
import type { ProseProps } from "./prose.ts";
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

export function luminance(hex: string) {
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

const flowProps = z.strictObject({
  steps: z.array(z.string().min(1).max(96).regex(/^[^\r\n]+$/).regex(/\S/)).min(2).max(8),
});

const line = (max:number) => z.string().min(1).max(max).regex(/^[^\r\n]+$/).regex(/\S/);
const paint = z.string().regex(/^#(?:[a-fA-F0-9]{3}|[a-fA-F0-9]{6})$/);
const coord = z.number().min(-200).max(200);
const frame = z.tuple([coord,coord,z.number().min(-720).max(720),z.number().min(0).max(400),z.number().min(0).max(100)]);
const portalProps = z.strictObject({
  title:line(44), caption:line(96).optional(),
  layers:z.array(z.strictObject({
    path:z.string().min(1).max(1024).optional(),
    circle:z.tuple([coord,coord,z.number().positive().max(160)]).optional(),
    fill:z.union([paint,z.literal("none")]).optional(), stroke:paint.optional(),
    width:z.number().min(.1).max(16).optional(), draw:z.boolean().optional(),
    frames:z.array(frame).min(1).max(8).optional(), delay:z.number().min(0).max(75).optional(),
  })).min(1).max(32),
});
export type Visual = z.infer<typeof portalProps>;

const actorId=z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,23}$/);
const stageProps=z.strictObject({
  title:line(80), background:paint.optional(),
  actors:z.array(z.strictObject({
    id:actorId, label:line(48), color:paint.optional(), glyph:line(8).optional(),
    layers:portalProps.shape.layers.optional(),
    shape:z.enum(["orb","tile","pill","plain","diamond","device"]).optional(),
  })).min(1).max(32),
  cues:z.array(z.strictObject({
    caption:line(240), rows:z.array(z.array(z.union([actorId,z.literal("-")])).min(1).max(12)).min(1).max(10),
    shot:z.tuple([z.number().min(0).max(160),z.number().min(0).max(100),z.number().min(1).max(6)]).optional(),
    focus:actorId.optional(), seconds:z.number().min(2).max(30).optional(),
    routes:z.array(z.strictObject({from:actorId,to:actorId,label:line(32).optional(),color:paint.optional()})).max(12).optional(),
  })).min(1).max(24),
});
type LegacyStage=z.infer<typeof stageProps>;
export type Stage=Omit<LegacyStage,"actors"|"cues"> & {
  studio?:Studio;
  trace?:Trace;
  cinema?:true;
  scenery?:Cinema["scenery"];
  structure?:Performance["structure"];
  actors:(LegacyStage["actors"][number] & Pick<Performance["actors"][number],"parts">)[];
  cues:(Omit<LegacyStage["cues"][number],"routes"> & {
    structure?:Performance["structure"];
    camera?:Cinema["cues"][number]["camera"];
    changes?:Cinema["cues"][number]["changes"];
    states?:PerformanceCue["states"];
    routes?:({from:string;to:string;label?:string;color?:string;group?:number;cargo?:Visual["layers"]})[];
  })[];
};

const diagramProps = z.strictObject({title:line(80),code:z.string().min(1).max(8192)});
const storyProps = z.strictObject({
  title: line(64), relation: z.enum(["sequence","cycle","compare"]),
  stages: z.array(z.strictObject({label:line(36),symbol:z.enum(storySymbols),detail:line(72).optional()})).min(2).max(4),
});

const csvProps = z.strictObject({name:z.string().min(1).max(255), dataRef:z.strictObject({source:z.literal("filesystem"),schemaId:z.literal("csv.v1"),locator:z.string().regex(/^attachment:[0-9a-f]{32}$/),snapshotId:z.string().regex(/^[0-9a-f]{64}$/)})});
export type Content = {kind:"portal";text:string;visual:Visual} | ({kind:"chart";text:string} & CsvCardProps) | ({ kind: "prose" } & ProseProps) | ({ kind: "diagram"; text: string; story?:Story; mermaid?:Diagram; stage?:Stage; composition?:Composition; figure?:Figure } & FlowProps);
export function regionsFor(content: Content, band: "focus" | "field") {
  if (content.kind === "portal") return [{id:"visual",role:"img",text:content.text}];
  if (content.kind === "chart") return describeCsv(content);
  if (content.kind === "diagram" && content.composition) return compositionRegions(content.composition,band);
  if (content.kind === "diagram" && content.figure) return assemblyRegions(content.figure,band);
  if (content.kind==="diagram" && content.stage?.studio) return studioRegions(content.stage);
  if (content.kind==="diagram" && content.stage?.trace) return traceRegions(content.stage);
  if (content.kind === "diagram" && content.stage) return content.stage.structure?performanceRegions(content.stage):stageRegions(content.stage);
  if (content.kind === "diagram" && content.mermaid) return diagramRegions(content.mermaid);
  if (content.kind === "diagram" && content.story) return describeStory(content.story, band);
  return content.kind === "diagram" ? describeFlow(content, band) : describe(content, band);
}

// Each region addresses its original UTF-16 range, even for duplicate labels,
// abbreviated field views and steps omitted from the middle of a diagram.
export function regionRanges(content: Content, band: "focus" | "field") {
  const visible = new Map(regionsFor(content, band).map(p => [p.id, p.text]));
  let offset = 0;
  return regionsFor(content, "focus").flatMap(p => {
    const start = content.text.indexOf(p.text, offset);
    if (start < 0) throw new Error("Missing region");
    offset = start + p.text.length;
    const text = visible.get(p.id);
    return text ? [{ id: p.id, start, end: start + text.length }] : [];
  });
}

function flowDefinition(buildDigest: string) {
  if (!/^[0-9a-f]{64}$/.test(buildDigest)) throw new Error("Missing flow module digest");
  return {
    componentId: "flow", version: 1, kind: "diagram" as const,
    displayName: "Flow", purpose: "Explore an ordered sequence of steps",
    propSchema: z.toJSONSchema(flowProps),
    lod: {
      focus: { minSize: { w: 250, h: 172 }, preferredSize: { w: 480, h: 400 }, maxAspect: 5, textMinPx: 16 },
      field: { minSize: { w: 174, h: 92 }, preferredSize: { w: 260, h: 124 }, maxAspect: 5, textMinPx: 14 },
    },
    subRegions: [{ id: "steps", label: "Steps", kind: "step", rect: { fn: "stepRegions" } }],
    affordances: [], a11y: { role: "list", describe: "describeFlow" },
    tokenPairs: [{ text: "text", surface: "surface" }], verify: "verifyFlow", reflowSensitive: true,
    implementation: { lane: "native", entry: "flow", buildDigest },
    authoredBy: { role: "human", at: Date.UTC(2026, 11, 11) },
  };
}

// Only bundled definitions can be registered. Look up identity before reading props.
export async function createCatalog(buildDigest: string, flowDigest: string, csvDigest?:string, storyDigest?:string, portalDigest?:string, mermaidDigest?:string, stageDigest?:string, performanceDigest?:string, figureDigest?:string, assemblyDigest?:string, cinemaDigest?:string, traceDigest?:string, compositionDigest?:string, studioDigest?:string) {
  const prose = definition(buildDigest), flow = flowDefinition(flowDigest);
  const theme = defaultTheme();
  for (const band of ["focus", "field"] as const) {
    for (const def of [prose, flow]) {
      const { minSize, preferredSize } = def.lod[band];
      if (minSize.w > preferredSize.w || minSize.h > preferredSize.h) throw new Error("Invalid LOD");
    }
    const sample = { text: "Heading\n\nFirst paragraph\n\nSecond paragraph", headingLevel: 2 };
    const sequence = { steps: ["Build", "Test", "Ship"] };
    if (!verify(sample, band, describe(sample, band)) ||
        !verifyFlow(sequence, band, describeFlow(sequence, band))) throw new Error("Invalid native component");
  }
  if (storyDigest !== undefined && !/^[0-9a-f]{64}$/.test(storyDigest)) throw new Error("Missing story digest");
  const story = { ...flow, componentId:"story", displayName:"Illustrated explanation",
    purpose:"Show a process, recurring cycle or comparison",
    lod:{...flow.lod,focus:{...flow.lod.focus,preferredSize:storySize}},
    propSchema:z.toJSONSchema(storyProps),
    subRegions:[{id:"stages",label:"Title and stages",kind:"step",rect:{fn:"storyRegions"}}],
    a11y:{role:"list",describe:"describeStory"},verify:"verifyStory",
    implementation:{lane:"native",entry:"story",buildDigest:storyDigest ?? ""} };
  if (portalDigest !== undefined && !/^[0-9a-f]{64}$/.test(portalDigest)) throw new Error("Missing portal digest");
  const portal = { ...flow, componentId:"portal", kind:"portal" as const, displayName:"Custom drawing",
    purpose:"Animate original vector artwork", propSchema:z.toJSONSchema(portalProps),
    lod:{focus:{...flow.lod.focus,minSize:{w:180,h:170}},field:{...flow.lod.field,minSize:{w:148,h:128}}},
    subRegions:[{id:"visual",label:"Drawing",kind:"container",rect:{fn:"bounds"}}],
    a11y:{role:"img",describe:"describePortal"}, verify:"verifyPortal",
    implementation:{lane:"native",entry:"portal",buildDigest:portalDigest ?? ""} };
  if (mermaidDigest !== undefined && !/^[0-9a-f]{64}$/.test(mermaidDigest)) throw new Error("Missing Mermaid digest");
  const mermaid = { ...flow, componentId:"mermaid", displayName:"Mermaid diagram",
    purpose:"Show labeled structures and relationships", propSchema:z.toJSONSchema(diagramProps),
    subRegions:[{id:"source",label:"Diagram lines",kind:"step",rect:{fn:"diagramRegions"}}],
    a11y:{role:"figure",describe:"diagramRegions"},verify:"diagramError",
    implementation:{lane:"native",entry:"mermaid",grammar,buildDigest:mermaidDigest ?? ""}};
  if (stageDigest !== undefined && !/^[0-9a-f]{64}$/.test(stageDigest)) throw new Error("Missing stage digest");
  const stage={...flow,componentId:"stage",displayName:"Live explanation",
    purpose:"Show changing relationships and illustrated actors across time",propSchema:z.toJSONSchema(stageProps),
    subRegions:[{id:"actors",label:"Actors at each cue",kind:"step",rect:{fn:"stageRegions"}}],
    a11y:{role:"figure",describe:"stageRegions"},verify:"verifyStage",
    implementation:{lane:"native",entry:"stage",buildDigest:stageDigest ?? ""}};
  if(performanceDigest!==undefined && !/^[0-9a-f]{64}$/.test(performanceDigest))throw Error("Missing performance digest");
  const performance={...stage,componentId:"performance",displayName:"Coordinated explanation",
    propSchema:z.toJSONSchema(performanceProps),verify:"resolvePerformance",
    implementation:{lane:"native",entry:"performance",buildDigest:performanceDigest??""}};
  if(figureDigest!==undefined && !/^[0-9a-f]{64}$/.test(figureDigest))throw Error("Missing figure digest");
  const figure={...flow,componentId:"figure",displayName:"Generated illustration",
    purpose:"Inspect named parts of a reusable drawing",propSchema:z.toJSONSchema(figureProps),
    subRegions:[{id:"parts",label:"Named parts",kind:"step",rect:{fn:"figureRegions"}}],
    a11y:{role:"figure",describe:"figureRegions"},verify:"resolveFigure",
    implementation:{lane:"native",entry:"figure",buildDigest:figureDigest??""}};
  if(assemblyDigest!==undefined && !/^[0-9a-f]{64}$/.test(assemblyDigest))throw Error("Missing assembly digest");
  const assembly={...figure,componentId:"assembly",displayName:"Articulated illustration",
    propSchema:z.toJSONSchema(assemblyProps),verify:"resolveAssembly",
    implementation:{lane:"native",entry:"assembly",buildDigest:assemblyDigest??""}};
  if(cinemaDigest!==undefined && !/^[0-9a-f]{64}$/.test(cinemaDigest))throw Error("Missing cinema digest");
  const cinema={...stage,componentId:"cinema",displayName:"Cinematic scene",
    propSchema:z.toJSONSchema(cinemaProps),verify:"resolveCinema",
    implementation:{lane:"native",entry:"cinema",buildDigest:cinemaDigest??""}};
  if(traceDigest!==undefined && !/^[0-9a-f]{64}$/.test(traceDigest))throw Error("Missing trace digest");
  const trace={...stage,componentId:"execution-trace",displayName:"Algorithm walkthrough",
    purpose:"Inspect source lines and data at successive execution steps",propSchema:z.toJSONSchema(traceProps),
    subRegions:[{id:"execution",label:"Code, variables and cells",kind:"step",rect:{fn:"traceRegions"}}],
    a11y:{role:"figure",describe:"traceRegions"},verify:"resolveTrace",
    implementation:{lane:"native",entry:"execution-trace",buildDigest:traceDigest??""}};
  if (compositionDigest !== undefined && !/^[0-9a-f]{64}$/.test(compositionDigest)) throw Error("Missing composition digest");
  const composition = {...flow,componentId:"composition",displayName:"Interactive composition",
    purpose:"Compose responsive text, data and animated vector layers with selectable views",
    propSchema:z.toJSONSchema(compositionProps),verify:"parseComposition",
    subRegions:[{id:"parts",label:"Parts by view",kind:"step",rect:{fn:"compositionRegions"}}],
    a11y:{role:"figure",describe:"compositionRegions"},
    implementation:{lane:"native",entry:"composition",buildDigest:compositionDigest ?? ""}};
  if(studioDigest!==undefined && !/^[0-9a-f]{64}$/.test(studioDigest))throw Error("Missing studio digest");
  const studio={...stage,componentId:"studio",version:3,displayName:"Authored scene",
    purpose:"Inspect the changing parts of an original visual explanation",propSchema:z.toJSONSchema(studioProps),
    subRegions:[{id:"art",label:"Drawing elements",kind:"step",rect:{fn:"studioRegions"}}],
    a11y:{role:"figure",describe:"studioRegions"},verify:"resolveStudio",
    implementation:{lane:"native",entry:"studio",buildDigest:studioDigest??""}};
  const definitions = [...(studioDigest?[studio]:[]),...(compositionDigest ? [composition] : []),...(traceDigest?[trace]:[]),...(cinemaDigest?[cinema]:[]),...(assemblyDigest?[assembly]:[]),...(figureDigest?[figure]:[]),...(performanceDigest?[performance]:[]),...(stageDigest ? [stage] : []), ...(mermaidDigest ? [mermaid] : []), ...(portalDigest ? [portal] : []), ...(storyDigest ? [story] : []), prose, flow, ...(csvDigest ? [{ ...flow, componentId:"csv",kind:"chart" as const,displayName:"CSV table and bar chart",purpose:"Inspect measured CSV values",propSchema:z.toJSONSchema(csvProps),subRegions:[{id:"cells",label:"Data cells",kind:"cell",rect:{fn:"cellBounds"}}],a11y:{role:"table",describe:"describeCsv"},implementation:{lane:"native",entry:"csv",buildDigest:csvDigest} }] : [])];
  const components = await Promise.all(definitions.map(async def =>
    ({ ...def, hash: await digest(def, def.implementation.buildDigest) })));
  const seed = { components, theme: { ...theme, hash: await digest(theme) } };
  const entries = new Map(components.filter(c=>c.componentId !== "studio" && c.componentId !== "composition" && c.componentId !== "execution-trace" && c.componentId !== "cinema" && c.componentId !== "story" && c.componentId !== "mermaid" && c.componentId !== "stage" && c.componentId !== "performance" && c.componentId !== "figure" && c.componentId !== "assembly").map(def => [def.kind, def]));
  const composed = components.find(c => c.componentId === "composition");
  const compositionRef:ComponentRef|undefined = composed && Object.freeze({
    componentId:composed.componentId, kind:composed.kind, version:composed.version, hash:composed.hash
  });
  const art=components.find(c=>c.componentId==="studio");
  const studioRef:ComponentRef|undefined=art && Object.freeze({
    kind:art.kind,componentId:art.componentId,version:art.version,hash:art.hash,
  });
  const execution=components.find(c=>c.componentId==="execution-trace");
  const traceRef:ComponentRef|undefined=execution && Object.freeze({
    kind:execution.kind,componentId:execution.componentId,version:execution.version,hash:execution.hash,
  });
  const movie=components.find(c=>c.componentId==="cinema");
  const cinemaRef:ComponentRef|undefined=movie && Object.freeze({
    kind:movie.kind,componentId:movie.componentId,version:movie.version,hash:movie.hash,
  });
  const articulated=components.find(c=>c.componentId==="assembly");
  const assemblyRef:ComponentRef|undefined=articulated && Object.freeze({
    kind:articulated.kind,componentId:articulated.componentId,version:articulated.version,hash:articulated.hash,
  });
  const drawn=components.find(c=>c.componentId==="figure");
  const figureRef:ComponentRef|undefined=drawn && Object.freeze({
    kind:drawn.kind,componentId:drawn.componentId,version:drawn.version,hash:drawn.hash,
  });
  const directed=components.find(c=>c.componentId==="performance");
  const performanceRef:ComponentRef|undefined=directed && Object.freeze({
    kind:directed.kind,componentId:directed.componentId,version:directed.version,hash:directed.hash,
  });
  const live=components.find(c=>c.componentId==="stage");
  const stageRef:ComponentRef|undefined=live && Object.freeze({
    kind:live.kind,componentId:live.componentId,version:live.version,hash:live.hash,
  });
  const diagrams = components.find(c=>c.componentId==="mermaid");
  const mermaidRef:ComponentRef | undefined = diagrams && Object.freeze({
    kind:diagrams.kind,componentId:diagrams.componentId,version:diagrams.version,hash:diagrams.hash,
  });
  const illustrated = components.find(c=>c.componentId === "story");
  const storyRef:ComponentRef | undefined = illustrated && Object.freeze({
    kind:illustrated.kind, componentId:illustrated.componentId, version:illustrated.version, hash:illustrated.hash,
  });
  function refFor(kind: Content["kind"]): ComponentRef {
    const { componentId, version, hash } = entries.get(kind)!;
    return Object.freeze({ kind, componentId, version, hash });
  }
  function resolve(identity: ComponentRef, props: Json): Content | undefined {
    const { kind, componentId, version, hash } = identity;
    if ((kind !== "diagram" && kind !== "prose" && kind !== "chart" && kind !== "portal") || !entries.has(kind)) return;
    if (componentId === "composition") {
      if (!compositionRef || kind !== "diagram" || version !== compositionRef.version || hash !== compositionRef.hash) return;
      const {data:composition} = parseComposition(props);
      if (!composition) return;
      return {kind,composition,steps:[],text:compositionRegions(composition,"focus").map(r=>r.text).join("\n")};
    }
    if(componentId==="studio"){
      if(!studioRef || kind!=="diagram")return;
      // The original bundled Studio definition is immutable. Its recordings
      // predate explicit finishes. Do not accept arbitrary historical hashes
      // or let a new property change the appearance of a v1 recording.
      const legacy=version===1 && hash==="c475b686a1a318d329521e8402471979ca880b761996960ddd633d06e06539ed";
      const v2=version===2 && hash==="8e10f062d95e85aeb831db620c3ccde016b8b6ac122a1733a5b4666e43cd16a6";
      if(legacy || v2){
        if(!props || typeof props!=="object" || Object.hasOwn(props,"semantic") ||
          legacy && Object.hasOwn(props,"finish"))return;
      }else if(version!==studioRef.version || hash!==studioRef.hash)return;
      const stage=resolveStudio(props);
      if(!stage)return;
      return {kind,stage,steps:[],text:studioRegions(stage).map(r=>r.text).join("\n")};
    }
    if(componentId==="execution-trace"){
      if(!traceRef || kind!=="diagram" || version!==traceRef.version || hash!==traceRef.hash)return;
      const stage=resolveTrace(props);
      if(!stage)return;
      return {kind,stage,steps:[],text:traceRegions(stage).map(r=>r.text).join("\n")};
    }
    if(componentId==="cinema"){
      if(!cinemaRef || kind!=="diagram" || version!==cinemaRef.version || hash!==cinemaRef.hash)return;
      const stage=resolveCinema(props);
      if(!stage)return;
      return {kind,stage,steps:[],text:stageRegions(stage).map(r=>r.text).join("\n")};
    }
    if(componentId==="assembly"){
      if(!assemblyRef || kind!=="diagram" || version!==assemblyRef.version || hash!==assemblyRef.hash)return;
      const figure=resolveAssembly(props);
      if(!figure)return;
      return {kind,figure,steps:[],text:assemblyRegions(figure,"focus").map(r=>r.text).join("\n")};
    }
    if(componentId==="figure"){
      if(!figureRef || kind!=="diagram" || version!==figureRef.version || hash!==figureRef.hash)return;
      const figure=resolveFigure(props);
      if(!figure)return;
      return {kind,figure,steps:[],text:figureRegions(figure,"focus").map(r=>r.text).join("\n")};
    }
    if(componentId==="performance"){
      if(!performanceRef || kind!=="diagram" || version!==performanceRef.version || hash!==performanceRef.hash)return;
      const stage=resolvePerformance(props);
      if(!stage)return;
      return {kind,stage,steps:[],text:performanceRegions(stage).map(r=>r.text).join("\n")};
    }
    if (componentId==="stage") {
      if (!stageRef || kind!=="diagram" || version!==stageRef.version || hash!==stageRef.hash) return;
      const parsed=stageProps.safeParse(props);
      if (!parsed.success || !verifyStage(parsed.data)) return;
      return {kind,stage:parsed.data,steps:[],text:stageRegions(parsed.data).map(r=>r.text).join("\n")};
    }
    if (componentId==="mermaid") {
      if (!mermaidRef || kind!=="diagram" || version!==mermaidRef.version || hash!==mermaidRef.hash) return;
      const parsed=diagramProps.safeParse(props);
      if (!parsed.success || diagramError(parsed.data.code)) return;
      return {kind,mermaid:parsed.data,steps:[],text:parsed.data.title+"\n"+parsed.data.code};
    }
    if (componentId === "story") {
      if (!storyRef || kind !== "diagram" || version !== storyRef.version || hash !== storyRef.hash) return;
      const parsed = storyProps.safeParse(props);
      if (!parsed.success || !verifyStory(parsed.data)) return;
      return {kind, story:parsed.data, steps:parsed.data.stages.map(s=>s.label),
        text:describeStory(parsed.data,"focus").map(s=>s.text).join("\n")};
    }
    const def = entries.get(kind)!;
    if (componentId !== def.componentId || version !== def.version || hash !== def.hash) return;
    if (kind === "portal") {
      const parsed = portalProps.safeParse(props);
      if (parsed.success && verifyPortal(parsed.data)) {
        const visual = parsed.data;
        return {kind,visual,text:[visual.title,visual.caption].filter(Boolean).join("\n")};
      }
    } else if (kind === "chart") {
      const parsed = csvProps.safeParse(props);
      if (parsed.success) return {kind,...parsed.data,text:parsed.data.name};
    } else if (kind === "diagram") {
      const parsed = flowProps.safeParse(props);
      if (parsed.success) return { kind, steps: parsed.data.steps, text: parsed.data.steps.join("\n") };
    } else {
      const parsed = proseProps.safeParse(props);
      if (parsed.success) return { kind, ...parsed.data };
    }
  }
  return {
    ref: refFor("prose"), storyRef, mermaidRef, stageRef, performanceRef, figureRef, assemblyRef, cinemaRef, traceRef, compositionRef, studioRef, refFor, resolve, hash: await digest(seed),
    manifest: () => structuredClone(seed),
    lod: (kind: Content["kind"]) => structuredClone(entries.get(kind)!.lod),
    accepts: (identity: ComponentRef, props: Json, previous?:Json) => {
      const content=resolve(identity,props);
      if(!content)return false;
      if(previous!==undefined && content.kind==="diagram" && content.stage?.studio)
        return preservesStudioIdentity(previous,content.stage.studio);
      return true;
    },
  };
}
