import {z} from "zod";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";

export const questions={
  graph:"Graph check: Dry run Kahn's topological sort algorithm for A -> B -> C. Animate the ready queue and output order. Explain why C is last in 6 steps.",
  cooling:"Cooling check: Animate the cooling of a hot metal part over time with a moving thermometer and synchronized history. It starts at 90 C in a room at 20 C. Halve the temperature difference each minute. Show temperature and difference at 0, 1, 2 and 3 minutes."
};
export const variants=["original","director","delegated"];
const count=z.number().int().nonnegative().safe();
const time=count.nullable();
const trial=z.strictObject({
  id:z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/),task:z.enum(["graph","cooling"]),
  variant:z.enum(variants),model:z.string().min(1).max(128),version:z.string().min(1).max(32),
  outcome:z.enum(["scene","text","error","timeout","interrupted","unconfirmed"]),
  elapsedMs:count,openingMs:time,sceneMs:time,commitMs:time,
  input:count.nullable(),output:count.nullable(),calls:count.nullable(),
  specialist:z.enum(["accepted","fallback","none","unknown"]),
  simplified:z.literal(true).optional(),
  fitted:z.literal(true).optional(),
  reason:z.enum(["transport","response","truncated","tool","arguments","parts","motion","signal","geometry","format","validation"]).optional(),
  customMotion:z.boolean().nullable(),correct:z.boolean().nullable(),
  cues:count
});
const assessment=z.strictObject({trial:z.string(),correct:count,total:count.positive()});
const rate=z.number().nonnegative();
const study=z.strictObject({trials:z.array(trial).min(1),assessments:z.array(assessment).default([]),
  usdPerMillion:z.strictObject({input:rate,output:rate}).optional()});

export function graphScore(rows){
  if(!rows.length || rows.some(r=>typeof r.ready!=="string" || typeof r.order!=="string"))return null;
  const chain=["A","B","C"];
  let previous=0;
  for(const {ready,order} of rows){
    const n=[0,1,2,3].find(i=>order==="["+chain.slice(0,i).join(",")+"]");
    if(n===undefined || n<previous || (ready!=="[]" && (n===3 || ready!=="["+chain[n]+"]")))return false;
    previous=n;
  }
  return previous===3 && rows.at(-1).ready==="[]";
}

export function coolingScore(samples){
  if(!samples.length || samples.some(row=>row.length!==2))return null;
  const expected=[[90,70],[55,35],[37.5,17.5],[28.75,8.75]];
  return samples.length===expected.length && samples.every((row,i)=>row.every((v,j)=>v===expected[i][j]));
}

function median(values){
  if(!values.length)return null;
  const sorted=values.slice().sort((a,b)=>a-b);
  return (sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2;
}

export function summarize(input){
  const {trials,assessments,usdPerMillion:prices}=study.parse(input);
  const ids=new Map();
  for(const t of trials){
    if(ids.has(t.id))throw Error("Duplicate trial ID");
    if(t.version!==trials[0].version || t.model!==trials[0].model)throw Error("Separate models and versions");
    if((t.simplified || t.fitted) && t.specialist!=="accepted" || t.reason && t.specialist!=="fallback" ||
      t.outcome==="scene" && t.sceneMs===null ||
      t.outcome!=="scene" && (t.correct!==null || t.customMotion!==null) ||
      t.sceneMs>t.elapsedMs || t.openingMs>t.elapsedMs)throw Error("Inconsistent trial");
    ids.set(t.id,t);
  }
  for(const a of assessments)if(a.correct>a.total || ids.get(a.trial)?.outcome!=="scene")throw Error("Invalid assessment");
  return [...new Set(trials.map(t=>t.task))].flatMap(task=>variants.map(variant=>{
    const group=trials.filter(t=>t.task===task && t.variant===variant);
    const successes=group.filter(t=>t.outcome==="scene");
    const measured=successes.filter(t=>t.correct!==null);
    const responses=assessments.filter(a=>group.includes(ids.get(a.trial)));
    const sum=key=>group.length && group.every(t=>t[key]!==null)?group.reduce((n,t)=>n+t[key],0):null;
    const input=sum("input"),output=sum("output");
    const known=input!==null && output!==null && successes.length>0;
    return {task,variant,trials:group.length,scenes:successes.length,
      failures:group.filter(t=>t.outcome!=="scene").map(t=>({id:t.id,outcome:t.outcome})),
      checked:measured.length,correct:measured.filter(t=>t.correct).length,
      accepted:group.filter(t=>t.specialist==="accepted").length,fallback:group.filter(t=>t.specialist==="fallback").length,
      simplified:group.filter(t=>t.simplified).length,
      fitted:group.filter(t=>t.fitted).length,
      rejected:group.filter(t=>t.specialist==="fallback").map(t=>({id:t.id,reason:t.reason??"unknown"})),
      motionChecked:successes.filter(t=>t.customMotion!==null).length,
      customMotion:successes.filter(t=>t.customMotion===true).length,
      medianElapsedMs:median(group.map(t=>t.elapsedMs)),
      medianCommitMs:median(successes.flatMap(t=>t.commitMs===null?[]:[t.commitMs])),
      medianOpeningMs:median(group.flatMap(t=>t.openingMs===null?[]:[t.openingMs])),
      medianSceneMs:median(successes.map(t=>t.sceneMs)),
      input,output,tokensPerScene:known?(input+output)/successes.length:null,
      usdPerScene:known && prices?(input*prices.input+output*prices.output)/1e6/successes.length:null,
      comprehension:responses.length?{assessments:responses.length,
        correct:responses.reduce((s,a)=>s+a.correct,0),total:responses.reduce((s,a)=>s+a.total,0)}:null};
  }));
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  console.log(JSON.stringify(summarize(JSON.parse(readFileSync(process.argv[2],"utf8").replace(/^\uFEFF/,""))),null,2));
}
