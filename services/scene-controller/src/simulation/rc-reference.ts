import {InvalidSimulation,type ModelRun} from "@ls/simulation";

// This independent reference applies only to an unambiguous, initially
// uncharged single RC step with explicit sample times. Never infer a circuit
// from the model's own title or silently rescale its authored artwork.
export function checkChargeTrace(prompt:string,run:ModelRun){
  if(!/\bcapacitor\b/i.test(prompt) || !/\b(?:from zero|uncharged)\b/i.test(prompt) ||
    !/\b(?:voltage|potential)\b/i.test(prompt) || !/\bcurrent\b/i.test(prompt) ||
    /\b(?:discharg\w*|nonideal|parallel|leakage|inductor|sinusoid\w*|negative|compare|ESR)\b/i.test(prompt))return;
  const one=(pattern:RegExp)=>{
    const matches=[...prompt.matchAll(pattern)];
    return matches.length===1?matches[0]:undefined;
  };
  const r=one(/(?:^|\s)(\d+(?:\.\d+)?)\s*(k?)(?:ohms?\b|Ω)/gi);
  const c=one(/(?:^|\s)(\d+(?:\.\d+)?)\s*(microfarads?|[µμu]F|mF|F)\b/g);
  const v=one(/(?:^|\s)(\d+(?:\.\d+)?)\s*(?:V|volts?)\s+step\b/gi);
  const sample=one(/\bat\s+(0(?:\s*,\s*\d+(?:\.\d+)?)*(?:\s*,?\s+and\s+\d+(?:\.\d+)?)?)\s+(?:seconds?|s)\b/gi);
  if(!r || !c || !v || !sample)return;
  const times=sample[1].match(/\d+(?:\.\d+)?/g)!.map(Number);
  const ohms=Number(r[1])*(r[2]?1000:1);
  const farads=Number(c[1])*(c[2]==="F"?1:c[2]==="mF"?1e-3:1e-6);
  const volts=Number(v[1]);
  if(times.length<2 || times.length>8 || !times.every((t,i)=>Number.isFinite(t) && (!i || t>times[i-1])) ||
    ![ohms,farads,volts,ohms*farads].every(n=>Number.isFinite(n) && n>0))return;
  if(run.frames.length!==times.length)
    throw new InvalidSimulation("Use exactly one step per requested sample in seconds ("+times.join(", ")+"). Include time zero.");
  const find=(units:string[],label:RegExp)=>{
    const candidates=run.signals.filter(s=>units.includes(s.unit??""));
    return candidates.length===1?candidates[0]:candidates.find(s=>label.test(s.label));
  };
  const voltage=find(["V","mV"],/capacitor|charge|^Vc$/i);
  const current=find(["A","mA","µA","μA","uA"],/current/i);
  if(!voltage || !current)throw new InvalidSimulation("Supply capacitor voltage in V and charging current in A or mA as signals.");
  const scale=(unit?:string)=>unit==="V" || unit==="A"?1:unit?.startsWith("m")?1e-3:1e-6;
  for(const [i,t] of times.entries()){
    const decay=Math.exp(-t/(ohms*farads));
    if(Math.abs(voltage.values[i*run.stride]*scale(voltage.unit)-volts*(1-decay))>volts*1e-4 ||
       Math.abs(current.values[i*run.stride]*scale(current.unit)-volts/ohms*decay)>volts/ohms*1e-4)
      throw new InvalidSimulation("Incorrect RC reading at "+t+" s. Use Vc=V*(1-exp(-t/(R*C))) and I=(V-Vc)/R in amperes. Multiply by 1000 for mA.");
  }
}
