import {formatReading,InvalidSimulation,type Model} from "@ls/simulation";
import {simulateModel} from "./model.ts";

// Only lower a closed, fully specified rate law. The general-purpose
// director retains every ambiguous question and every other calculation.
// Visual composition always comes from the agent.
function clock(text:string){
  const matches=[...text.matchAll(/\bat\s+(0(?:\s*,\s*\d+(?:\.\d+)?)*(?:\s*,?\s+and\s+\d+(?:\.\d+)?)?)\s+(minutes?|seconds?)\b/gi)];
  if(matches.length!==1)return;
  const times=matches[0][1].match(/\d+(?:\.\d+)?/g)!.map(Number);
  const dt=times[1];
  if(times.length<2 || times.length>8 || !(dt>0) || dt>1e6 ||
     times.some((t,i)=>!Number.isFinite(t) || Math.abs(t-dt*i)>1e-9))return;
  return {times,dt,seconds:/^sec/i.test(matches[0][2]),rest:text.replace(matches[0][0],"")};
}

function specified(text:string):Model|undefined{
  if(/\b(?:if|instead|without|not|never|no|except|changing|variable|varying|compare|additional|leak\w*|evaporat\w*|mix\w*|drain\w*|heater|heating|kelvin|fahrenheit|capacity|inflow|outflow|stop\w*|until|delay\w*|reverse\w*|then|assume|after|before|explain why|code)\b|[%=]/i.test(text))return;
  const samples=clock(text);
  if(!samples)return;
  const {times,dt,rest}=samples;
  const paired=/\b(?:histor(?:y|ies)|plot|paired|two views|separate views)\b/i.test(text);
  if(samples.seconds){
    const distance=rest.match(/\b(?:a|an|the|along)\s+(\d+(?:\.\d+)?)\s*(?:m|meters?|metres?)\s+(?:rail|track)\b/i);
    const origin=rest.match(/\bstarts? at (\d+(?:\.\d+)?)\s*(?:m|meters?|metres?)\b/i);
    const speed=rest.match(/\b(?:constant|uniform) (?:speed|velocity) (?:of )?(\d+(?:\.\d+)?)\s*m\/s\b/i);
    if(!distance || !origin || !speed || !/\b(?:right|rightwards?|positive direction)\b/i.test(rest) ||
      !/\bremaining\b/i.test(rest) || !/\bposition\b/i.test(rest) || /\b(?:left|acceleration|accelerates?|turns?|friction)\b/i.test(rest) ||
      /\d/.test(rest.replace(distance[0],"").replace(origin[0],"").replace(speed[0],"")))return;
    const length=+distance[1],start=+origin[1],v=+speed[1];
    if(v<=0 || start+v*times.at(-1)!>length)return;
    return {title:"Constant velocity along a track",paired,
      initial:{x:start,v,dt,length},next:{x:"x+v*dt"},derive:{remaining:"length-x"},
      assumption:"Rightward motion at "+formatReading(v)+" m/s on a "+formatReading(length)+" m track.",
      checks:["x>=0 && remaining>=0","abs(x+remaining-length)<1e-7"],
      signals:[{key:"x",label:"Position",unit:"m"},{key:"remaining",label:"Remaining distance",unit:"m"}],
      steps:times.map(t=>formatReading(t)+" s · Position {x} m. The remaining distance is {remaining} m.")};
  }
  const cooling=/\bcooling\b/i.test(text) && /\b(?:difference|gap)\b/i.test(text);
  if(cooling){
    const law=rest.match(/\b(?:halve (?:the )?(?:temperature )?(?:difference|gap)|(?:temperature )?(?:difference|gap) halves) (?:each|every) (?:(\d+(?:\.\d+)?) )?minutes?\b/i);
    const initial=rest.match(/\bstarts? at ([+-]?\d+(?:\.\d+)?)\s*°?\s*C\b/i);
    const ambient=rest.match(/\b(?:room|ambient)(?: temperature)? (?:at|is|of) ([+-]?\d+(?:\.\d+)?)\s*°?\s*C\b/i);
    if(!initial || !ambient || !law || /\d/.test(rest.replace(initial[0],"").replace(ambient[0],"").replace(law[0],"")))return;
    const T=+initial[1],room=+ambient[1],interval=Number(law[1]??1);
    if(!(T>room && interval>0))return;
    return {title:"Cooling toward room temperature",paired,
      assumption:"The temperature gap halves every "+formatReading(interval)+" min at a fixed ambient temperature.",
      initial:{T,room,dt,interval},next:{T:"room+(T-room)*2^(-dt/interval)"},derive:{gap:"T-room"},
      checks:["T>=room","gap>=0"],
      signals:[{key:"T",label:"Temperature",unit:"C"},{key:"gap",label:"Gap to room",unit:"C"}],
      steps:times.map((t,i)=>formatReading(t)+" min · "+(i?"The part cools to ":"The part starts at ")+
        "{T} C, {gap} C above the room.")};
  }
  const pump=rest.match(/\b(?:transfers?|pumps?)\s+(\d+(?:\.\d+)?)\s*(?:liters?|litres?|L)\s+per minute from tank ([A-Z]) to tank ([A-Z])\b/i);
  if(!pump || !/\b(?:conserv\w*|closed|constant)\b/i.test(text))return;
  const from=pump[2].toUpperCase(),to=pump[3].toUpperCase();
  const initial=[...rest.matchAll(/\b(?:tank\s+)?([a-z])\s+(?:holds|contains|starts with|has)\s+(\d+(?:\.\d+)?)\s*(?:liters?|litres?|L)\b/gi)];
  if(from===to || initial.length!==2 ||
     /\d/.test(rest.replace(pump[0],"").replace(initial[0][0],"").replace(initial[1][0],"")))return;
  const values=new Map(initial.map(m=>[m[1].toUpperCase(),+m[2]]));
  const a=values.get(from),b=values.get(to),rate=+pump[1];
  if(a===undefined || b===undefined || rate<=0 || rate*times.at(-1)!>a)return;
  return {title:"Volume transfer from "+from+" to "+to,paired,
    assumption:"A closed system moves "+formatReading(rate)+" L per minute. The total volume stays constant.",
    initial:{[from]:a,[to]:b,rate,dt,total:a+b},next:{[from]:from+"-rate*dt",[to]:to+"+rate*dt"},
    checks:[from+">=0",to+">=0","abs("+from+"+"+to+"-total)<1e-7"],
    signals:[from,to].map(key=>({key,label:"Tank "+key,unit:"L"})),
    steps:times.map(t=>formatReading(t)+" min · "+from+" holds {"+from+"} L and "+to+" holds {"+to+"} L. Total {total} L.")};
}

export function explicitModel(text:string){
  const program=specified(text);
  if(!program)return;
  try{
    const verified=simulateModel(program,undefined,false,text);
    return {program,preview:verified.views[0]};
  }catch(error){
    if(!(error instanceof InvalidSimulation))throw error;
  }
}
