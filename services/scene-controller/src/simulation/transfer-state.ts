// Resolve cause references against the ordered, admitted graph. Actors may
// invent state names. Causality and conservation are checked locally.
type Step={
  payload:string;
  uses?:number[]|null;
  state?:string|null;
  operation?:"forward"|"convert"|"combine"|null;
};
type Edge={from:number;to:number};
type Actor={id:string;label:string};
export const control=/controller|control unit|\b(?:mcu|plc|pid)\b/i;
const normalize=(s:string)=>s.normalize("NFKC").toLowerCase().replace(/[\s_-]+/g,"");

// Recognize only unambiguous unit claims. Never infer physical equality from
// a shared carrier animation (e.g. two electrical pulses).
const quantities=[
  ["voltage",/\bvoltage\b/i,/\b(?:[munpk]?V|(?:milli|micro|kilo)?volts?)\b/i],
  ["current",/\bcurrent\b/i,/\b(?:[munpk]?A|(?:milli|micro|kilo)?amperes?)\b/i],
  ["charge",/\bcharge\b/i,/\b(?:[munp]?C|(?:micro|nano|pico)?coulombs?)\b/i],
  ["power",/\bpower\b/i,/\b(?:[mkM]?W|(?:milli|kilo|mega)?watts?)\b/i],
  ["energy",/\benergy\b/i,/\b(?:[mkM]?J|(?:milli|kilo|mega)?joules?)\b/i],
  ["force",/\bforce\b/i,/\b(?:[mk]?N|newtons?)\b/i],
  ["pressure",/\bpressure\b/i,/\b(?:[kM]?Pa|pascals?)\b/i],
  ["frequency",/\bfrequency\b/i,/\b(?:[kMG]?Hz|hertz)\b/i],
  ["speed",/\bspeed\b/i,/\b(?:rpm|m\/s)\b/i]
] as const;

function dimension(payload:string){
  const words=quantities.filter(([,pattern])=>pattern.test(payload));
  const symbols=Array.from(payload.matchAll(/\d\s*([a-z]+(?:\/s)?)\b/gi),m=>m[1]);
  const units=quantities.filter(([, ,unit])=>symbols.some(s=>unit.test(s)));
  if(words.length===1 && units.length===1 && words[0]!==units[0])throw Error("Inconsistent payload");
  return words.length===1?words[0][0]:units.length===1?units[0][0]:undefined;
}

export function verifyTransfers(actors:Actor[],edges:Edge[],steps:Step[],feedback?:string,merge=false){
  const inbox=actors.map(()=>new Map<number,number>());
  const dimensions=steps.map(s=>dimension(s.payload));
  const states=steps.map(s=>s.state?normalize(s.state):undefined);
  const byState=new Map<string,string>();
  // Preserve each ancestry path separately. Merging two inputs must not
  // let an unrelated sensor on one branch validate a loop on the other.
  const paths:number[][][]=[];
  for(const [i,{from,to}] of edges.entries()){
    const {uses}=steps[i];
    const received=inbox[from];
    // The most recent signal from a given sender supersedes older values.
    const dependencies=uses?.map(n=>n-1)??[...received.values()];
    const operation=steps[i].operation??(dependencies.length>1?"combine":
      dependencies.length && states[i] && states[dependencies[0]]===states[i]?"forward":undefined);
    if(new Set(dependencies).size!==dependencies.length ||
      dependencies.some(j=>j>=i || j<0 || edges[j].to!==from || received.get(edges[j].from)!==j))
      throw Error("Invalid dependency");
    if(!dependencies.length && (received.size || operation || from!==edges[0].from &&
      edges.some(e=>e.to===from)))throw Error("Premature transfer");
    if(operation==="combine" && dependencies.length<2 ||
       operation==="forward" && dependencies.length!==1)throw Error("Invalid dependency");
    if(operation==="convert" && states[i] && dependencies.some(j=>states[i]===states[j]))
      throw Error("State mismatch");
    if(operation==="forward"){
      const j=dependencies[0];
      if(states[j] && states[i] && states[j]!==states[i] ||
        dimensions[j] && dimensions[i] && dimensions[j]!==dimensions[i])throw Error("State mismatch");
      states[i]??=states[j];
      dimensions[i]??=dimensions[j];
    }
    const state=states[i],unit=dimensions[i];
    if(state==="")throw Error("Missing state");
    if(state && unit){
      if(byState.has(state) && byState.get(state)!==unit)throw Error("State mismatch");
      byState.set(state,unit);
    }
    paths.push(dependencies.length?dependencies.flatMap(j=>paths[j].map(p=>[...p,to])):[[from,to]]);
    inbox[to].set(from,i);
  }
  if(merge && !paths.some(routes=>new Set(routes.map(path=>path[0])).size>=2))
    throw Error("Missing independent inputs");
  // A disconnected side cycle cannot establish feedback. Require the
  // measured return to be causally downstream of the control action.
  if(feedback){
    const roles=actors.map(a=>a.id+" "+a.label);
    const sensor=/sensor|encoder|detector|transducer|tachometer/i;
    const controls=roles.flatMap((s,i)=>control.test(s)?[i]:[]);
    const sensors=roles.flatMap((s,i)=>sensor.test(s)?[i]:[]);
    const processes=roles.flatMap((s,i)=>/\b(?:motor|actuator|plant|pump|heater|valve|fan)\b/i.test(s) &&
      !controls.includes(i) && !sensors.includes(i)?[i]:[]);
    if(control.test(feedback) && !controls.length || sensor.test(feedback) && !sensors.length)
      throw Error("Open feedback");
    const roots=controls.length?controls:[edges[0].from];
    const closed=paths.some(routes=>routes.some(route=>{
      const start=route.indexOf(route[route.length-1]);
      const loop=route.slice(start,-1);
      // The first event can be a measurement. Rotate the observed cycle
      // to the control action before checking which stages precede sensing.
      return roots.some(c=>{
        const at=loop.indexOf(c);
        if(at<0 || !sensors.length)return at>=0;
        const downstream=loop.slice(at+1).concat(loop.slice(0,at));
        return downstream.some((s,j)=>s!==c && sensors.includes(s) &&
          (!processes.length || downstream.slice(0,j).some(p=>processes.includes(p))));
      });
    }));
    if(!closed)throw Error("Open feedback");
  }
}
