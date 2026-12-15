import type { Stage } from "@ls/catalog";

// A visual treatment cannot add participants, facts or routes to a recording.
const treatments={
  watershed:{paper:"#edf8f8",ink:"#113447",accent:"#035a84",tones:["#009cab","#14679d","#705588","#287865"]},
  signal:{paper:"#08182b",ink:"#e3f3ff",accent:"#6bf5dd",tones:["#63e5f7","#ffad70","#9da4ff","#ffcd65","#63e8c4"]},
  orbit:{paper:"#14142d",ink:"#fff7ea",accent:"#ffcb78",tones:["#ffbd60","#cfacff","#8ad6ff","#ffa8ab"]},
  folio:{paper:"#fff6e7",ink:"#392725",accent:"#a8371a",tones:["#e66b45","#358686","#b37613","#af5462"]},
  grove:{paper:"#f3f5e6",ink:"#213f34",accent:"#28624b",tones:["#26764d","#ae583a","#7b6eaf","#248185"]}
};
export type Treatment=keyof typeof treatments;
type Actor=Stage["actors"][number];
export function waterRole(a:Actor){
  const text=a.label.toLowerCase();
  if(/^(?:the )?(?:sun|sunlight|solar heat|solar energy)$/.test(text.trim()))return "sun";
  if(/^(?:the )?(?:air|atmosphere)$/.test(text.trim()))return "air";
  if(/evapor|vapou?r|transpir|steam/.test(text))return "vapor";
  if(/condens|cloud/.test(text))return "cloud";
  if(/precipit|rain|snow/.test(text))return "rain";
  if(/runoff|river|stream|infiltrat|groundwater/.test(text))return "river";
  if(/ocean|lake|collect|reservoir|\bsea\b/.test(text))return "water";
  return a.glyph?.replace(/^@/,"");
}

export function waterMark(a:Actor){
  return ["cloud","water","vapor","rain","river","air"].includes(waterRole(a)??"");
}

// Keep the model's explicit artwork. For a bare label, prefer a literal
// illustration to a repeated initial. Never use these hints to infer edges.
const symbols:[RegExp,string][]=[
  [/^(air|atmosphere)$/i,"air"],[/\bsoils?\b/i,"soil"],
  [/\b(sun|sunlight)\b/i,"sun"],[/\bmoon\b/i,"moon"],[/\bearth\b/i,"earth"],
  [/\b(leaf|plants?|trees?)\b/i,"leaf"],[/\b(lamps?|bulbs?)\b/i,"light"],
  [/\b(code|repository|source code)\b/i,"code"],[/\b(tests?|testing)\b/i,"test"],
  [/\b(server|servers|host)\b/i,"server"],[/\b(cpu|chip|processor)\b/i,"chip"],
  [/\b(database|storage|cache)\b/i,"data"],[/\b(router|wifi)\b/i,"signal"],
  [/\b(packages?|parcels?|warehouse)\b/i,"box"],[/\b(factory|plant site)\b/i,"factory"],
  [/\b(delivery|truck|shipping)\b/i,"truck"],[/\b(customer|user|person)\b/i,"person"]
];
export const inferredSymbol=(a:Actor)=>a.parts?.length || a.glyph?"":symbols.find(([re])=>re.test(a.label))?.[1]??"";

export function designStage(stage:Stage){
  if(!stage.structure)return;
  const subject=[stage.title,...stage.actors.map(a=>a.label)].join(" ").toLowerCase();
  const aquatic=/\b(water cycle|hydrolog\w*|ocean|evaporation|rainfall)\b/.test(subject) &&
    /\b(clouds?|condensation|vapou?r|rain|precipitation|water cycle)\b/.test(subject);
  const name:Treatment=stage.structure==="cycle" && aquatic ? "watershed":
    /\b(orbit\w*|eclipse|solar system|moon|astronom\w*|planet\w*)\b/.test(subject)?"orbit":
    /\b(plant\w*|ecosystem|garden|life cycle|carbon|leaf|seed\w*|photosynthesis|food chain)\b/.test(subject)?"grove":
    stage.structure==="network" || /\b(circuits?|bulbs?|voltage|servers?|processor|pipeline|router|database|cache|cpu|api)\b/.test(subject)?"signal":
    stage.structure==="cycle"?"orbit":"folio";
  const hasSun=name==="watershed" && stage.actors.some(a=>waterRole(a)==="sun");
  return {name,hasSun,...treatments[name]};
}
export type Design=ReturnType<typeof designStage>;
