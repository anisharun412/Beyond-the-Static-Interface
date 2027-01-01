import {z} from "zod";
import {compileExpression,InvalidSimulation,type StateTable,type Value} from "./expressions.ts";

const name=z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,19}$/)
  .refine(s=>!Object.hasOwn(Object.prototype,s) && !["tick","pi","prototype"].includes(s));
const line=(max:number)=>z.string().trim().min(1).max(max).regex(/^[^\r\n]+$/);
const numeric=z.number().min(-1e15).max(1e15);
const expression=line(320);
const equations=z.record(name,expression);
const color=z.string().regex(/^#[a-f0-9]{6}$/i);
export const modelSchema=z.strictObject({
  title:line(52),assumption:line(160),
  initial:z.record(name,z.union([numeric,z.array(numeric).min(1).max(32)])),
  next:equations,derive:equations.optional(),
  checks:z.array(expression).min(1).max(8),
  signals:z.array(z.strictObject({
    key:name,label:line(22),unit:line(10).optional(),min:numeric.optional(),max:numeric.optional()
  })).min(1).max(6),
  steps:z.array(line(200)).min(2).max(8),
  substeps:z.number().int().min(1).max(12).optional(),
  art:z.array(z.array(z.union([line(320),numeric])).min(4).max(8)).min(1).max(32).optional(),
  layout:z.string().trim().min(1).max(8192).optional(),
  companionLayout:z.string().trim().min(1).max(8192).optional(),
  paired:z.boolean().optional(),background:color.optional(),accent:color.optional()
});
export type Model=z.infer<typeof modelSchema>;
export type ModelFrame=Record<string,Value>;
function fail(message:string):never{throw new InvalidSimulation(message);}
export function parseModel(input:unknown){
  const parsed=modelSchema.safeParse(input);
  if(!parsed.success){
    const issue=parsed.error.issues[0];
    fail("Check simulation model "+(issue.path.join(".")||"fields")+". "+issue.message.slice(0,140));
  }
  return parsed.data;
}

export function formatReading(x:number){
  return String(Number(x.toPrecision(6)));
}

// Quantities in prose are not checked by the expression interpreter. If a
// caption asserts a literal measurement or ratio, use the model's readings
// instead. Keep integer identifiers (block 2, lane 3) and qualitative prose.
function unboundQuantity(template:string,units:string[]){
  const text=template.replace(/\{\w+\}/g,"#");
  if(/\b(?:half|halves|quarters?|thirds?|twice|double|triple|[a-z]+-fold)\b|[¼½¾⅓⅔]/i.test(text))return true;
  if(/\d[.,]\d|\d\s*(?:%|°|\/\s*\d)|(?:=|≈|:|\bis\b|\bto\b|\bof\b)\s*[+-]?\d/i.test(text))return true;
  return Array.from(text.matchAll(/\d+\s*([a-zA-ZµΩ]+)/g)).some(m=>units.includes(m[1]));
}

// Only interpret direct statements about a named signal at the current
// cue. A hypothetical, a future prediction or an unlabeled pronoun is
// outside this narrow check. Match the longest label first ("pressure"
// and "outlet pressure" can both be present).
function contradictsStep(template:string,signals:{label:string;values:number[]}[],end:number,stride:number){
  if(!end)return false;
  const roles=[...signals].sort((a,b)=>b.label.length-a.label.length);
  for(const clause of template.toLowerCase().split(/[.;,·]|(?:\band\b|\bwhile\b|\bbut\b)/)){
    const text=clause.trim().replace(/^(?:the |now )/,"");
    const role=roles.find(s=>text.startsWith(s.label.toLowerCase()+" "));
    if(!role || /\b(?:if|unless|before|after|relative to|compared|earlier|later)\b/.test(text))continue;
    const verb=text.slice(role.label.length+1).match(/^(rises|increases|climbs|grows|falls|decreases|drops|declines|stays (?:constant|steady|unchanged)|remains (?:constant|steady|unchanged))(?=$|\s+(?:to|at|by|from)\b)/)?.[1];
    if(!verb)continue;
    const expected=/^(?:rises|increases|climbs|grows)$/.test(verb)?1:/^(?:stays|remains)/.test(verb)?0:-1;
    const prior=Number(formatReading(role.values[end-stride])),value=Number(formatReading(role.values[end]));
    if(Math.sign(value-prior)!==expected)return true;
  }
  return false;
}

// Initial state is the first cue. Updates read one immutable prior snapshot,
// then all destinations advance together. Derived values and assertions run
// on every intermediate tick, even when the drawing displays fewer cues.
export function executeModel(p:Model){
  const names=Object.keys(p.initial),updates=Object.entries(p.next);
  const derived=Object.entries(p.derive??{});
  if(!updates.length || names.length+derived.length>32)fail("Use at least one update and at most 32 variables.");
  if(p.paired===false && p.companionLayout)fail("Enable paired mode for a companion.");
  if(p.art && p.layout)fail("Choose art or layout for the primary view.");
  const known=new Set([...names,"tick","pi"]);
  const observations=derived.map(([key,expr])=>{
    if(known.has(key))fail("Derived variables need distinct names.");
    const fn=compileExpression(expr,known);
    known.add(key);
    return {key,fn};
  });
  const changes=updates.map(([key,expr])=>{
    if(!Object.hasOwn(p.initial,key))fail("Initialize "+key+" before updating it.");
    return {key,fn:compileExpression(expr,known)};
  });
  const checks=p.checks.map(s=>compileExpression(s,known));
  const stride=p.substeps??1;
  let state:StateTable=new Map(Object.entries(p.initial));
  const samples:ModelFrame[]=[];
  for(let tick=0;tick<=(p.steps.length-1)*stride;tick++){
    if(tick){
      const next=new Map(state);
      for(const {key,fn} of changes){
        const value=fn(state),start=p.initial[key];
        if(Array.isArray(start)!==Array.isArray(value) ||
          Array.isArray(value) && Array.isArray(start) && value.length!==start.length)
          fail("Keep the shape of "+key+" fixed.");
        next.set(key,value);
      }
      state=next;
    }
    state.set("tick",tick);
    state.set("pi",Math.PI);
    for(const {key,fn} of observations)state.set(key,fn(state));
    for(const [i,check] of checks.entries()){
      if(check(state)!==1)fail("Model check "+(i+1)+" failed at tick "+tick+". Correct the equations or assumptions.");
    }
    samples.push(Object.fromEntries(state));
  }
  const frames=samples.filter((_,i)=>i%stride===0);
  const seen=new Set<string>(),labels=new Set<string>();
  const signals=p.signals.map(signal=>{
    // A role must remain stable across frames. The timeline and step
    // captions already carry time, so remove redundant time suffixes
    // before checking uniqueness. Never expose an unresolved variable.
    const label=signal.label.replace(/\s+(?:(?:at|@|t\s*=)\s*)?\{tick\}(?:\s*(?:ms|s|sec(?:onds?)?|min(?:utes?)?|h|hours?|ticks?))?$/i,"").trim();
    if(!label || /[{}]/.test(label) || /[{}]/.test(signal.unit??""))
      fail("Use fixed signal names and units. Put placeholders only in step captions.");
    const s={...signal,label};
    if(seen.has(s.key) || labels.has(s.label))fail("Give each signal a unique key and label.");
    seen.add(s.key);labels.add(s.label);
    const values=samples.map(f=>{
      const v=f[s.key];
      if(typeof v!=="number")fail("Signal "+s.key+" needs a scalar variable.");
      return v;
    });
    const min=s.min??Math.min(0,...values);
    const max=s.max??Math.max(min+1e-12,...values);
    if(!(min<max) || values.some(v=>v<min || v>max))fail("Signal "+s.key+" is outside its declared scale.");
    return {...s,min,max,values};
  });
  if(!signals.some(s=>s.values.some(v=>v!==s.values[0])))fail("At least one signal must change. Include a clock for steady state.");
  const steps=p.steps.map((template,i)=>{
    const caption=template.replace(/\{(\w+)\}/g,(_,key:string)=>{
      const v=frames[i][key];
      if(typeof v!=="number")fail("Unknown scalar in caption: "+key+".");
      return formatReading(v);
    });
    if(/[{}]/.test(caption) || caption.length>230)fail("Use short captions with {variable} substitutions.");
    if(unboundQuantity(template,signals.map(s=>s.unit??"")) || contradictsStep(template,signals,i*stride,stride)){
      const readings=signals.map(s=>s.label+" "+formatReading(s.values[i*stride])+(s.unit?" "+s.unit:""));
      const result=readings.join(" · ");
      return result.length<=230?result:"Tick "+i*stride+" · "+readings.slice(0,3).join(" · ");
    }
    return caption;
  });
  return {frames,signals,steps,stride};
}
export type ModelRun=ReturnType<typeof executeModel>;
