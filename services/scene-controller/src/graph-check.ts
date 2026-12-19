// Check the ready/output partition independently of the generated narrative.
// Only explicit short vertex names in Kahn dry runs have this contract.
function dependencies(prompt:string){
  if(!/\bkahn\b/i.test(prompt))return;
  const edges=[...prompt.matchAll(/\b([A-Za-z0-9_]{1,6})\s*(?:->|→)\s*(?=([A-Za-z0-9_]{1,6})\b)/g)]
    .map(m=>[m[1],m[2]] as const);
  if(!edges.length || edges.length!==(prompt.match(/->|→/g)??[]).length)return;
  const nodes=new Set(edges.flat());
  if(nodes.size>8 || [...nodes].join(",").length>30)return;
  return edges;
}

const guide="For this Kahn graph use IDs ready and order. Both are bracketed lists of vertex names, such as [] or [A,B]. Show a snapshot AFTER each step. Append dequeued vertices to order and remove them from ready in the SAME step. Never keep emitted vertices in ready. Finish with an empty ready queue.";

export function graphGuide(prompt:string){
  return dependencies(prompt)?" "+guide:"";
}

function vertices(raw:string|undefined):string[]{
  if(!raw || !/^\[\s*(?:\w+(?:\s*,\s*\w+)*)?\s*\]$/.test(raw.trim()))throw Error(guide);
  return raw.match(/\w+/g)??[];
}

export function checkGraph(prompt:string, frames:{variables:{name:string,value:string}[]}[]){
  const edges=dependencies(prompt);
  if(!edges)return;
  // An edge list alone defines a closed vertex set. A separate vertex list
  // may also name isolated vertices which are absent from every edge.
  const known=new Set(edges.flat());
  const closed=!/\b(?:vertices|nodes|isolated|disconnected)\b/i.test(prompt);
  let previous:string[]=[];
  for(const [i,frame] of frames.entries()){
    const fields=new Map(frame.variables.map(v=>[v.name,v.value]));
    const ready=vertices(fields.get("ready")),order=vertices(fields.get("order"));
    const where="Step "+(i+1)+". ";
    if(previous.some((v,k)=>order[k]!==v))throw Error(where+"Keep the emitted order and append new vertices only.");
    const seen=new Set<string>();
    for(const v of [...order,...ready]){
      if(closed && !known.has(v))throw Error(where+"Use only vertices named in the input edges.");
      if(seen.has(v))throw Error(where+"Each vertex occurs once. Remove emitted vertices from ready.");
      seen.add(v);
    }
    const emitted=new Set<string>();
    for(const v of order){
      if(edges.some(([a,b])=>b===v && !emitted.has(a)))throw Error(where+"Emit predecessors before dependent vertices.");
      emitted.add(v);
    }
    if(edges.some(([a,b])=>ready.includes(b) && !emitted.has(a)))
      throw Error(where+"A blocked vertex cannot be ready.");
    previous=order;
    if(i===frames.length-1 && (ready.length || edges.flat().some(v=>
      !emitted.has(v) && !edges.some(([a,b])=>b===v && !emitted.has(a)))))
      throw Error("Finish processing all unblocked vertices. The final ready queue must be empty.");
  }
}
