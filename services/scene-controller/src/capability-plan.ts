import type {Studio} from "@ls/catalog";
import {axialQuestion,serialQuestion} from "./simulation/axial-span.ts";
import {StoryError} from "./simulation/story-critique.ts";
import {textOnlyRequest} from "@ls/protocol";
import {likelySystem} from "./simulation/index.ts";
import {cacheInput} from "./simulation/cache.ts";
import {likelyModel} from "./simulation/model-guide.ts";
import {wantsDirector} from "./explanation-director.ts";
import {spatialQuestion,storyQuestion,dischargeQuestion} from "./simulation/spatial-film.ts";
import {driveKind} from "./simulation/transmission.ts";
import {signalQuestion} from "./simulation/signal-film.ts";
import {railContact,sliderQuestion} from "./simulation/sweep.ts";

type Capability="pairedPaths"|"pairedWiring"|"section"|"close"|"profile"|"exploded"|"axial"|"series"|"actors"|"routes"|"cueEdit"|"parts"|"slidingContact"|"voltageDivider"|"handoff"|"assembly"|"motion";
type Renderer={kind:string;provides:Capability[];min:number;max:number;fast:boolean};
const renderers=[
  {kind:"paths",provides:["actors","routes","cueEdit","pairedPaths"],min:1,max:6,fast:true},
  {kind:"wiring",provides:["parts","section","close","slidingContact","voltageDivider","pairedWiring"],min:4,max:4,fast:true},
  {kind:"network",provides:["actors","routes","cueEdit"],min:1,max:12,fast:true},
  {kind:"story",provides:["parts","section","close","profile","exploded"],min:3,max:5,fast:true},
  {kind:"rail",provides:["parts","section","close","slidingContact"],min:3,max:5,fast:true},
  {kind:"slider",provides:["parts","section","close","slidingContact","voltageDivider"],min:4,max:4,fast:true},
  {kind:"span",provides:["parts","section","close","axial","series"],min:3,max:5,fast:true},
  {kind:"signal",provides:["handoff"],min:2,max:8,fast:true},
  {kind:"assembly",provides:["assembly"],min:2,max:8,fast:true},
  {kind:"rig",provides:["motion"],min:2,max:8,fast:false}
] satisfies Renderer[];
const words=["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve"];
const countPattern=/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[ -]+(shots?|cues?|views?|scenes?|handoffs?|actors?|participants?|nodes?|stations?)\b/gi;

// Only the planning copy is normalized. Keep the original request in the user
// message and pass measurements, schedules and model inputs through verbatim.
export function planVisual(prompt=""){
  const counts=new Set<number>(),cast=new Set<number>();
  const topic=prompt.replace(countPattern,(match:string,n:string,unit:string,offset:number)=>{
    if(offset && /[.,/-]/.test(prompt[offset-1]) && /\d/.test(prompt[offset-2]))return match;
    const count=/^\d+$/.test(n)?Number(n):words.indexOf(n.toLowerCase());
    if(/^(actors?|participants?|nodes?|stations?)$/i.test(unit))cast.add(count);
    else counts.add(count);
    return (words[count]??n)+match.slice(n.length);
  });
  const count=counts.values().next().value;
  const actorCount=cast.values().next().value;
  const system=likelySystem(prompt);
  const cache=!system && cacheInput(prompt);
  const lesson=!system && !cache && wantsDirector(prompt);
  const model=!system && likelyModel(prompt);
  const numeric=!lesson && model && /\d/.test(topic);
  const needs:Capability[]=[];
  const compare=/\b(?:compare|comparison|side[ -]by[ -]side|synchroni[sz]\w*|in sync)\b/i.test(topic);
  const paths=compare && /\b(?:paths?|routes?|handoffs?|workflow|pipeline)\b/i.test(topic) &&
    /\b(?:alternative|alternate|what if|versus|vs|two (?:paths|routes|workflows|pipelines))\b/i.test(topic);
  const wiring=compare && sliderQuestion(topic) &&
    /\b(?:opposite|reversed?|swapped?|flipped|inverted)\s+(?:end |terminal )?(?:wiring|polarit\w*|leads|terminals|connections|ends)\b/i.test(topic);
  const paired=(paths || wiring) && !/\b(?:no animation|do not compare|without compar\w*|execute|run (?:the|my)|live data|measure[ds]?)\b/i.test(topic);
  const subject=paired?topic.replace(/\b(?:compare|comparison)\b/gi,"show"):topic;
  if(!system && !cache && !lesson && !textOnlyRequest(prompt) &&
      !/\d|\b(?:mermaid|dashboard|code|briefly|one sentence|table only|short answer|compare|no animation)\b/i.test(subject)){
    const graph=/\b(?:network|routing|route|flow|handoff|workflow|process|dependency|transfer|directed)[ -](?:diagram|map|graph|network)\b/i.test(topic);
    const transfer=/\b(?:routes?|sends?|passes?|travels?|goes|moves?|handoffs?|hands? off|transfers?|flows?|from|through)\b|→|->/i.test(topic);
    const persistent=/\b(?:keep|retain|reuse)\b.{0,36}\b(?:actors|participants|nodes|stations)\b.{0,20}\b(?:visible|on screen|in view)\b/i.test(topic);
    if((paths && paired || (graph || persistent) && transfer) && (paired || !/\bsimulate\b/i.test(topic)) && !/\b(?:calculate|plot|state machine)\b/i.test(topic)){
      needs.push("actors","routes");
      if(paths && paired)needs.push("pairedPaths");
      if(/\b(?:editable|edit|change|redirect|reverse)\b/i.test(topic))needs.push("cueEdit");
    }else if(storyQuestion(subject) || paired && wiring){
      needs.push("parts");
      if(wiring && paired)needs.push("pairedWiring");
      if(/\b(?:cutaway|cross[ -]section)\b/i.test(topic))needs.push("section");
      if(/\b(?:close[ -]?up|magnify)\b/i.test(topic))needs.push("close");
      if(/\b(?:profile|side|end) view\b/i.test(topic))needs.push("profile");
      if(/\bexploded view\b/i.test(topic))needs.push("exploded");
      if(axialQuestion(topic)){
        needs.push("axial");
        if(serialQuestion(topic))needs.push("series");
      }
      if(sliderQuestion(topic))needs.push("slidingContact","voltageDivider");
      else if(railContact(topic))needs.push("slidingContact");
    }else if(signalQuestion(topic))needs.push("handoff");
    else if(dischargeQuestion(topic) || driveKind(topic))needs.push("assembly");
    else if(spatialQuestion(topic))needs.push("motion");
  }
  const fitsCast=!cast.size || needs.includes("actors") && cast.size===1 &&
    actorCount!==undefined && actorCount>=2 && actorCount<=(needs.includes("pairedPaths")?8:12) && (!needs.includes("pairedPaths") || actorCount>=3);
  const renderer=needs.length && counts.size<=1 && fitsCast?renderers.find((r:Renderer)=>
    (r.kind==="paths")===needs.includes("pairedPaths") && (r.kind==="wiring")===needs.includes("pairedWiring") &&
    needs.every(c=>r.provides.includes(c)) && (count===undefined || count>=r.min && count<=r.max)):undefined;
  return {topic:subject,needs,count,actorCount,system,cache,lesson,model,numeric,renderer,
    story:!!renderer && needs.includes("parts"),network:!!renderer && needs.includes("routes")};
}

// Check the compiled result before admission. A schema-valid drawing can
// still omit a requested relationship or move in the opposite direction.
export function reviewPlan(plan:ReturnType<typeof planVisual>,film:Studio){
  if(plan.count!==undefined && film.steps.length!==plan.count)
    throw new StoryError("Use exactly "+plan.count+" shots. Keep valid parts unchanged.");
  const graph=film.semantic;
  if(plan.needs.includes("voltageDivider") && !graph?.wiring)
    throw new StoryError("Use the compact slider tool with highEnd and destination to bind the terminals.");
  if(plan.needs.includes("slidingContact") && !graph?.plan.shots.some(s=>s.sweep))
    throw new StoryError("Keep a named rail and a single bound sweep in the editable plan.");
  if(!plan.needs.includes("axial"))return;
  if(!graph?.plan.coupling || plan.needs.includes("series") && !graph.plan.coupling.second)
    throw new StoryError("Preserve the fixed support, material and moving end for each requested span.");
  if(graph.plan.coupling.second)return;
  const stroke=graph.plan.shots.find(s=>s.lengthRatio!=null && s.lengthRatio!==1);
  const shorten=/\b(?:compress|shorten|contract)\w*\b/i.test(plan.topic);
  const extend=/\b(?:stretch|extend|elongat|lengthen)\w*\b/i.test(plan.topic);
  if(stroke && shorten!==extend && shorten!==(stroke.lengthRatio!<1))
    throw new StoryError("Change the first working lengthRatio to "+(shorten?"below":"above")+" 1 to match the requested stroke. Preserve the supports.");
}
