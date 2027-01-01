import {formatReading,InvalidSimulation,type Model} from "@ls/simulation";
import {simulateModel} from "./model.ts";

// Only lower a closed, fully specified rate law. The general-purpose
// director retains every ambiguous question and every other calculation.
// Visual composition always comes from the agent.
export function sampleClock(text:string){
  const matches=[...text.matchAll(/\bat\s+(0(?:\s*,\s*\d+(?:\.\d+)?)*(?:\s*,?\s+and\s+\d+(?:\.\d+)?)?)\s+(minutes?|seconds?|hours?)\b/gi)];
  if(matches.length!==1)return;
  const times=matches[0][1].match(/\d+(?:\.\d+)?/g)!.map(Number);
  const dt=times[1];
  if(times.length<2 || times.length>8 || !(dt>0) || dt>1e6 ||
     times.some((t,i)=>!Number.isFinite(t) || Math.abs(t-dt*i)>1e-9))return;
  return {times,dt,unit:matches[0][2].toLowerCase(),seconds:/^sec/i.test(matches[0][2]),rest:text.replace(matches[0][0],"")};
}

// Convert only a closed, dimensioned law with two complementary readings.
// Keep the clock and the invariant here, outside the artwork request.
function complementary(samples:NonNullable<ReturnType<typeof sampleClock>>):Model|undefined{
  const {rest,dt,times,seconds}=samples;
  if(!seconds || !/\bhistor(?:y|ies)\b/i.test(rest) ||
    /\b(?:if|until|except|instead|compare|changing|variable|varying|accelerat\w*|decelerat\w*|reverse\w*|delay\w*|then|after|before|code|nonlinear|friction|scattering|scatter|gain|leak\w*|additional|losses|speed|torque|energy|efficiency|intensity|calculate|also)\b|[%=]/i.test(rest))return;
  const clean=(...terms:string[])=>{
    const left=terms.reduce((s,term)=>s.replace(term,""),rest);
    return !/[\d°]|\b(?:not|never|without|no|half|halves|double\w*|twice|stop\w*|counterclockwise|anticlockwise|reflect\w*|rate|every|each|per)\b/i.test(left);
  };
  const arc=rest.match(/\bclockwise from (\d+(?:\.\d+)?) degrees? (?:towards?|to) (?:a |the )?(?:stop at )?(\d+(?:\.\d+)?) degrees?\b/i);
  const rate=rest.match(/\b(?:advances?|rotates?|moves?|turns?) (?:at )?(\d+(?:\.\d+)?) degrees? per second\b/i);
  if(arc && rate && /\bremaining angle\b/i.test(rest) && !/counter[ -]clockwise/i.test(rest) && clean(arc[0],rate[0])){
    const angle=+arc[1],limit=+arc[2],omega=+rate[1];
    if(!(omega>0 && limit>angle && limit<=1080 && angle+omega*times.at(-1)!<=limit))return;
    return {title:"Clockwise rotation toward a stop",paired:true,
      assumption:"Uniform clockwise rotation at "+formatReading(omega)+" deg/s to "+formatReading(limit)+" deg.",
      initial:{angle,limit,omega,dt},next:{angle:"angle+omega*dt"},derive:{remaining:"limit-angle"},
      checks:["angle>=0 && remaining>=0","abs(angle+remaining-limit)<1e-7"],
      signals:[{key:"angle",label:"Angle",unit:"deg"},{key:"remaining",label:"Remaining angle",unit:"deg"}],
      steps:times.map(t=>formatReading(t)+" s · Clockwise angle {angle} deg with {remaining} deg to go.")};
  }
  const input=rest.match(/\b[Ss]tart(?:s|ing)? (?:at|with) (\d+(?:\.\d+)?) (mW|W)\b/);
  const law=rest.match(/\b(?:(?:each|every) second (?:the )?(?:\w+ ){0,2}halves (?:the )?transmitted power|(?:the )?transmitted power halves (?:each|every) second)\b/i);
  const reflection=rest.match(/\bno reflection\b/i);
  if(input && law && reflection && /\babsorbed power\b/i.test(rest) &&
    /\b(?:laser|optical|light|beam)\b/i.test(rest) && clean(input[0],law[0],reflection[0])){
    const source=+input[1],unit=input[2];
    if(!(source>0 && source<=1e8 && Number.isInteger(dt) && times.at(-1)!<=40) ||
      [...rest.matchAll(/\b(?:mW|W|kW|MW|watts?|milliwatts?)\b/g)].some(m=>m[0]!==unit))return;
    return {title:"Transmission and absorption",paired:true,
      assumption:"Fixed incident power. No reflection or scattering. Transmission halves each second.",
      initial:{power:source,source,dt},next:{power:"power*0.5^dt"},derive:{absorbed:"source-power"},
      checks:["power>=0 && absorbed>=0","abs(power+absorbed-source)<1e-7"],
      signals:[{key:"power",label:"Transmitted",unit,min:0,max:source},{key:"absorbed",label:"Absorbed",unit,min:0,max:source}],
      steps:times.map(t=>formatReading(t)+" s · {power} "+unit+" passes through and {absorbed} "+unit+" is absorbed.")};
  }
}

// Accept the adjective form of the same closed law, with arbitrary object
// names. "If" can introduce the law itself, never an extra condition.
function normalizeCooling(text:string){
  const subject=/\b(?:a|an|the)\s+([+-]?\d+(?:\.\d+)?)\s*°?\s*C\s+([A-Za-z][A-Za-z-]*(?:\s+[A-Za-z][A-Za-z-]*){0,4})\s+cools?\s+in\s+(?:a|an|the)\s+([+-]?\d+(?:\.\d+)?)\s*°?\s*C\s+room\b/i;
  const match=text.match(subject);
  if(!match || /\b(?:not|never|without|if|and|or|per|above|below|warmer|cooler|difference|gap)\b/i.test(match[2]))return text;
  const changed=text.replace(subject,"cooling $2 starts at $1 C in a room at $3 C");
  return changed.replace(/\broom at ([+-]?\d+(?:\.\d+)?) C if (?:the )?(?=(?:temperature )?(?:gap|difference) halves (?:each|every) )/i,"room at $1 C. ");
}

// Compound percentage change of a single named, nonnegative reading.
// Require a complete law and exactly one requested observable. Defer mixed
// rates, fractional sampling periods and conversions to the model.
function percentage(samples:NonNullable<ReturnType<typeof sampleClock>>):Model|undefined{
  const {times,dt,unit,rest}=samples;
  const match=rest.match(/\b(intensity|brightness|amplitude|density|concentration|luminance|irradiance|power|charge|energy|voltage|current) starts? at (\d+(?:\.\d+)?) (units?|mW|W|V|A|mA|J|Wh|lux) and (falls|rises|decreases|increases|drops|grows) by (\d+(?:\.\d+)?)\s*(?:percent|%) (?:each|every|per) (second|minute|hour)\b/i);
  if(!match || !Number.isInteger(dt))return;
  const [,name,amount,units,verb,rate,periodName]=match;
  const period=periodName.toLowerCase();
  if(!unit.startsWith(period))return;
  const tail=rest.slice(match.index!+match[0].length).trim();
  if(!new RegExp("^[?.!,]?\\s*(?:(?:show|give|plot) (?:the )?"+name+"\\s*)?[.?!]?$","i").test(tail))return;
  const prefix=rest.slice(0,match.index!);
  if(/[\d%=]|\b(?:not|except|additional|constant|instead|change|variable|until|threshold|delay|offset|twice|double|other|then|also|versus|compare|without|per|every|each|both)\b/i.test(prefix) ||
    (prefix.match(/\bif\b/gi)?.length??0)>1)return;
  const rising=/^(?:rises|increases|grows)$/i.test(verb);
  const start=Number(amount),percent=Number(rate);
  if(!(start>0 && start<=1e8 && percent>0 && percent<100) || times.at(-1)!>100)return;
  const label=name[0].toUpperCase()+name.toLowerCase().slice(1);
  const timeUnit=period==="second"?"s":period==="minute"?"min":"h";
  return {title:label+(rising?" growth":" decay"),
    initial:{reading:start,factor:1+(rising?1:-1)*percent/100,dt},
    next:{reading:"reading*factor^dt"},checks:["reading>=0"],
    assumption:"Each "+period+" the "+name.toLowerCase()+(rising?" increases":" decreases")+" by "+formatReading(percent)+"% of its previous value.",
    signals:[{key:"reading",label,unit:units}],
    steps:times.map(t=>formatReading(t)+" "+timeUnit+" · "+label+" {reading} "+units+".")};
}

function specified(text:string):Model|undefined{
  const samples=sampleClock(text);
  if(!samples)return;
  const compounded=percentage(samples);
  if(compounded)return compounded;
  if(samples.unit.startsWith("hour"))return;
  const pair=complementary(samples);
  if(pair)return pair;
  if(/\b(?:if|instead|without|not|never|no|except|changing|variable|varying|compare|additional|leak\w*|evaporat\w*|mix\w*|drain\w*|heater|heating|kelvin|fahrenheit|capacity|inflow|outflow|stop\w*|until|delay\w*|reverse\w*|then|assume|after|before|explain why|code)\b|[%=]/i.test(text))return;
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
    if(!initial || !ambient || !law || /[\d°]|\b(?:double\w*|halve\w*|every|each|per|twice|increase\w*|constant rate)\b/i
      .test(rest.replace(initial[0],"").replace(ambient[0],"").replace(law[0],"")))return;
    const T=+initial[1],room=+ambient[1],interval=Number(law[1]??1);
    if(!(T>room && interval>0))return;
    const subject=rest.match(/\bcooling ([a-z][a-z-]*(?: [a-z][a-z-]*){0,4}) starts? at\b/i)?.[1];
    const noun=subject && subject.length<=40 && !/^(a|an|the|of|in|at|from|for)\b/i.test(subject)?subject:"part";
    return {title:noun==="part"?"Cooling toward room temperature":"Cooling the "+noun,paired,
      assumption:"The temperature gap halves every "+formatReading(interval)+" min at a fixed ambient temperature.",
      initial:{T,room,dt,interval},next:{T:"room+(T-room)*2^(-dt/interval)"},derive:{gap:"T-room"},
      checks:["T>=room","gap>=0"],
      signals:[{key:"T",label:"Temperature",unit:"C"},{key:"gap",label:"Gap to room",unit:"C"}],
      steps:times.map((t,i)=>formatReading(t)+" min · The "+noun+(i?" cools to ":" starts at ")+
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
  const program=specified(normalizeCooling(text));
  if(!program)return;
  try{
    const verified=simulateModel(program,undefined,false,text);
    return {program,preview:verified.views[0]};
  }catch(error){
    if(!(error instanceof InvalidSimulation))throw error;
  }
}
