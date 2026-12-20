import {InvalidSimulation,type ModelRun} from "@ls/simulation";

// Only the prompt supplies the initial condition, ambient, halving interval
// and sample times. A self-consistent but different equation is still wrong.
export function checkThermalTrace(prompt:string,run:ModelRun){
  if(!/\bcooling\b/i.test(prompt) ||
    /\b(?:compare|instead|not|never|variable|changing|heater|heating|fahrenheit|kelvin)\b/i.test(prompt))return;
  const law=prompt.match(/\b(?:halve (?:the )?(?:temperature )?(?:difference|gap)|(?:temperature )?(?:difference|gap) halves) (?:each|every) (?:(\d+(?:\.\d+)?) )?minutes?\b/i);
  const temps=[...prompt.matchAll(/([+-]?\d+(?:\.\d+)?)\s*°?\s*C\b/gi)];
  const initial=prompt.match(/\bstarts? at ([+-]?\d+(?:\.\d+)?)\s*°?\s*C\b/i);
  const ambient=prompt.match(/\b(?:room|ambient)(?: temperature)? (?:at|is|of) ([+-]?\d+(?:\.\d+)?)\s*°?\s*C\b/i);
  const samples=[...prompt.matchAll(/\bat (0(?:\s*,\s*\d+(?:\.\d+)?)*(?:\s*,?\s+and\s+\d+(?:\.\d+)?)?)\s+minutes?\b/gi)];
  if(!law || temps.length!==2 || !initial || !ambient || samples.length!==1)return;
  const times=samples[0][1].match(/\d+(?:\.\d+)?/g)!.map(Number);
  const start=Number(initial[1]),room=Number(ambient[1]),interval=Number(law[1]??1);
  if(start<=room || interval<=0 || ![start,room,interval].every(Number.isFinite) ||
    times.length<2 || times.length>8 || !times.every((t,i)=>Number.isFinite(t) && (!i || t>times[i-1])))return;
  const gap=/gap|difference|excess|delta|above|^dT\b|Δ/i;
  const signals=run.signals.filter(s=>/^(?:°?\s*C|degrees? Celsius|Celsius)$/i.test(s.unit??""));
  const temperature=signals.filter(s=>!gap.test(s.label) && !/ambient|room|environment/i.test(s.label) &&
    (/temp|part|object|metal|^T\b/i.test(s.label) || /^T$/i.test(s.key)));
  const difference=signals.filter(s=>gap.test(s.label));
  const needsGap=/\b(?:show|give|plot|report|track|include)\b[^.!?\n]*\b(?:difference|gap|excess)\b/i.test(prompt);
  if(run.frames.length!==times.length || temperature.length!==1 || (needsGap && difference.length!==1))
    throw new InvalidSimulation("Use one cue per sample, a Part temperature signal and a Difference signal in C.");
  for(const [i,t] of times.entries()){
    const delta=(start-room)*2**(-t/interval);
    if(Math.abs(temperature[0].values[i*run.stride]-room-delta)>1e-5 ||
      difference.some(s=>Math.abs(s.values[i*run.stride]-delta)>1e-5))
      throw new InvalidSimulation("Incorrect cooling at "+t+" min. Use room + (initial - room) * 2^(-minutes / "+interval+").");
  }
}
