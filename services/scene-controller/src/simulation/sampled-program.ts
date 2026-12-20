import {z} from "zod";
import type {sampleClock} from "./explicit-model.ts";
import {modelSchema} from "@ls/simulation";

type Clock=NonNullable<ReturnType<typeof sampleClock>>;

// Keep identity, initialization and update together. The ordinary model
// validator and interpreter still own every expression and invariant.
const quantity=modelSchema.shape.signals.element.extend({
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

export function scalarProgram(input:unknown,clock:Clock){
  const parsed=schema(clock).safeParse(input);
  if(!parsed.success)return;
  const {quantities,steps,...rest}=parsed.data;
  const keys=quantities.map(q=>q.key);
  if(keys.includes("dt") || new Set(keys).size!==keys.length)return;
  const unit=clock.unit.startsWith("hour")?"h":clock.seconds?"s":"min";
  return {
    ...rest,
    initial:Object.fromEntries([["dt",clock.dt],...quantities.map(q=>[q.key,q.start])]),
    next:Object.fromEntries(quantities.map(q=>[q.key,q.next])),
    signals:quantities.map(({start,next,...signal})=>signal),
    steps:steps.map((step,i)=>clock.times[i]+" "+unit+" · "+step)
  };
}
