type Actor={id:string;label:string};
type Edge={from:number;to:number};
type Destination={source?:string;target:string};
const key=(s:string)=>s.toLowerCase().replace(/[\s_-]+/g,"");

// Only unambiguous single deliveries have a stopping point. A return,
// fan-out, comparison or recovery must keep its own explanation.
export function destination(prompt:string,down?:string[]):Destination|undefined{
  if(/\b(?:acknowledg\w*|back|repl(?:y|ies)|responses?|returns?|feedback|loops?|both|each|parallel|redundan\w*|multicast|broadcast|subscribers|multiple|several|two|alternative\w*|duplicate\w*|retry|again|retransmi\w*|recover\w*|round[- ]trip|bidirectional|reverse|vice versa)\b/i.test(prompt))return;
  if(down){
    const [source,target]=down;
    // A failed link is symmetric. An explicit travel direction takes priority.
    const direction=/\bfrom (?:a |the )?([\w-]+) to (?:a |the )?([\w-]+)/i.exec(prompt);
    if(direction && key(direction[1])===key(target) && key(direction[2])===key(source))
      return {source:target,target:source};
    if(direction && (key(direction[1])!==key(source) || key(direction[2])!==key(target)))return;
    return {source,target};
  }
  const match=/\b(?:to|wakes?|stored in|arrives? at|reaches)\s+(?:the |an? )?([a-z][\w-]*(?: [a-z][\w-]*){0,2})[?.!]*$/i.exec(prompt.trim());
  // Avoid interpreting purpose clauses ("to reduce latency") as devices.
  if(match && /^to /i.test(match[0]) && !/^to (the |an? )/i.test(match[0]) &&
    !/\b(?:from|through|travels?|routes?|flows?)\b/i.test(prompt))return;
  if(!match || /\b(and|or|by|via|using|through|from|with|in|when|if|into|correct|control|convert|make|reach|send)\b/i.test(match[1]))return;
  return {target:match[1]};
}

// A hop can use only a source that has already been reached. For a named
// one-way delivery, accept a complete prefix only. Never invent a missing
// link, switch payloads or reorder an explanation to make it look plausible.
export function deliveryLength(actors:Actor[],edges:Edge[],goal?:Destination){
  const start=edges[0].from;
  if(goal?.source && key(actors[start].id)!==key(goal.source))throw Error("Wrong origin");
  const findTarget=(name:string)=>{
    const exact=actors.findIndex(a=>key(a.id)===key(name) || key(a.label)===key(name));
    if(exact>=0)return exact;
    const candidates=actors.map((a,i)=>({i,label:a.label.toLowerCase()}))
      .filter(a=>a.label.endsWith(" "+name.toLowerCase()));
    if(candidates.length===1)return candidates[0].i;
    throw Error("Missing destination");
  };
  const end=goal && findTarget(goal.target);
  const seen=new Set([start]);
  for(const [i,{from,to}] of edges.entries()){
    if(!seen.has(from))throw Error("Premature transfer");
    if(goal && (seen.has(to) || i>0 && edges[i-1].to!==from))throw Error("Unexpected detour");
    if(to===end){
      if(i===0)throw Error("Missing intermediate");
      return i+1;
    }
    seen.add(to);
  }
  if(goal)throw Error("Missing destination");
  return edges.length;
}
