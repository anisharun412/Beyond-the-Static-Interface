import {z} from "zod";
import type {sampleClock} from "./explicit-model.ts";
import {modelSchema} from "@ls/simulation";

type Clock=NonNullable<ReturnType<typeof sampleClock>>;

// Keep identity, initialization and update together. The ordinary model
// validator and interpreter still own every expression and invariant.
const quantity=modelSchema.shape.signals.element.extend({
  key:modelSchema.shape.signals.element.shape.key.refine(k=>k!=="dt"),
  start:z.number().min(-1e15).max(1e15),
  next:z.string().trim().min(1).max(320).describe("Expression for the next sample using OLD values and dt. No assignment.")
});

export function scalarTask(clock:Clock|undefined,prompt:string){
  return !!clock && /\b(?:each|every|per)\b/i.test(prompt) &&
    !/\b(?:array|matrix|vector|algorithm|cache|scheduler|stack|state machine|substeps?|integrat\w*|recursive|circuit|capacitor|inductor|tank|tanks|oscillator|spring|acceleration)\b/i.test(prompt);
}

function schema(clock:Clock){
  return z.strictObject({
    title:modelSchema.shape.title,assumption:modelSchema.shape.assumption,
    quantities:z.array(quantity).min(1).max(6),
    checks:modelSchema.shape.checks,
    steps:z.array(modelSchema.shape.steps.element.max(160)).length(clock.times.length)
  });
}

export function scalarTool(clock:Clock,film:object){
  const {$schema:_,...parameters}=z.toJSONSchema(schema(clock),{target:"draft-7"});
  return {type:"function",function:{name:"simulate_model",
    description:"Describe the evolving quantities and their illustration together. The controller runs the samples.",
    parameters:{...parameters,properties:{...parameters.properties,film},required:[...parameters.required!,"film"]}}};
}

export function scalarGuide(clock:Clock){
  return "Call simulate_model once. Write one quantities entry per requested reading: key (short ASCII name), label (one or two words), unit, numeric start and next (plain math string). Use only the previous keys, constants, dt, tick, + - * / ^ and min/max as needed. dt is supplied as "+clock.dt+" "+clock.unit+". Never declare dt or tick. Do not include an assignment or result in next. All next expressions run simultaneously. Give a checks array of true comparisons such as nonnegative bounds using >=. Keep assumption one short sentence. Give "+clock.times.length+" short qualitative steps, starting at zero, no literal measurements. The controller adds the sample times. Use the exact keys in film. ";
}

// Some providers echo supplied clock metadata or spell a dimensionless
// unit as "". Accept only redundant values with identical semantics.
export function compileSamples(input:unknown,clock:Clock){
  const contract=schema(clock);
  const parsed=contract.extend({
    steps:z.unknown().optional(),
    quantities:z.array(quantity.extend({unit:quantity.shape.unit.or(z.literal(""))})).min(1).max(6),
    dt:z.literal(clock.dt).optional(),substeps:z.literal(1).optional(),paired:z.boolean().optional()
  }).safeParse(input);
  if(!parsed.success){
    const [field,,child]=parsed.error.issues[0].path;
    const category=field==="quantities"?child==="key"?"identity":"quantity":
      field==="checks"?"check":field==="title" || field==="assumption"?"description":"fields";
    return {issue:category};
  }
  const {quantities,steps:rawSteps,dt:_,substeps:__,...rest}=parsed.data;
  const keys=quantities.map(q=>q.key);
  if(new Set(keys).size!==keys.length)return {issue:"identity"};
  const unit=clock.unit.startsWith("hour")?"h":clock.seconds?"s":"min";
  // The clock, not the number of authored captions, determines how many
  // simultaneous updates execute. Do not guess where a missing cue belongs.
  // Substitute computed readings for the entire sequence if prose fails.
  const authored=contract.shape.steps.safeParse(rawSteps);
  // This script is shared by the early preview, final art and plot fallback.
  // Camera directions and references to optional paint cannot be promised.
  const shot=/\b(?:camera (?:moves?|zooms?|pans?)|zoom (?:in|out)|wide (?:view|shot)|close[ -]?up|pan to|heat paths?|reference line|dashed lines?|arrows?|silhouette|highlighted|illustration|on screen)\b/i;
  const usable=authored.success && authored.data.every(s=>!shot.test(s) && !/[{}]/.test(
    s.replace(/\{(\w+)\}/g,(token,key)=>keys.includes(key)?"":token)));
  const readings=quantities.slice(0,2).map(q=>q.label+" {"+q.key+"}"+(q.unit?" "+q.unit:"")).join(" · ");
  const steps=usable?authored.data:clock.times.map(()=>readings);
  return {program:{
    ...rest,
    initial:Object.fromEntries([["dt",clock.dt],...quantities.map(q=>[q.key,q.start])]),
    next:Object.fromEntries(quantities.map(q=>[q.key,q.next])),
    signals:quantities.map(({start,next,unit,...signal})=>unit?{...signal,unit}:signal),
    steps:steps.map((step,i)=>clock.times[i]+" "+unit+" · "+step)
  }};
}

export function scalarProgram(input:unknown,clock:Clock){
  return compileSamples(input,clock).program;
}
