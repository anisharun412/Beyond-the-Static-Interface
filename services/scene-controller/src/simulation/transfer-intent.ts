type Actor={id:string;label:string};
type Edge={from:number;to:number};
type Destination={source?:string;target:string};
function requestedReadout(q:string){
  return /\b(?:on|onto|at|to)\s+(?:a |the |an )?(?:[\w-]+\s+){0,2}(?:display|screen|readout)[?.!]*$/i.test(q) &&
    !/\b(?:without|no|instead of|ignore|remove)\b/i.test(q);
}
export function checkReadout(q:string,actors:Actor[],edges:Edge[]){
  if(!requestedReadout(q))return;
  const target=actors[edges.at(-1)!.to];
  if(!/\b(?:display|screen|readout|lcd|oled|monitor)\b/i.test(target.label.replaceAll("_"," ")))
    throw Error("Missing destination");
}
const key=(s:string)=>s.toLowerCase().replace(/[\s_-]+/g,"");

// A publish/subscribe explanation has a different goal from a single path.
// A subscription binding or a routing key alone is not an event delivery.
function subscriberCount(prompt:string){
  if(!/\b(?:publish\w*|broker)\b/i.test(prompt) ||
    !/\b(?:event|message)\b/i.test(prompt) ||
    /\b(?:filter\w*|except|only one|offline|fail\w*|unsubscrib\w*|acknowledg\w*|retr\w*|duplicate\w*|reply)\b/i.test(prompt))return;
  const number=/\b(two|three|four)\s+(?:independent\s+)?subscribers\b/i.exec(prompt)?.[1].toLowerCase();
  return number==="two"?2:number==="three"?3:number==="four"?4:undefined;
}

export function transferRequirements(prompt:string){
  const count=subscriberCount(prompt);
  const hints:string[]=[];
  if(requestedReadout(prompt))
    hints.push("The last beat MUST deliver the computed result to a separate actor labeled Display. Use id display. End there.");
  if(/\bultrasonic\b/i.test(prompt) && /\becho\b/i.test(prompt) && /\bdistance\b/i.test(prompt))
    hints.push("Start with the returning echo. Focus on the receiver, timer, distance calculation and readout. No numeric carrier frequencies. Explain why the round-trip time is halved.");
  if(count)hints.push("Show a publisher handing the event to a broker and one event copy from that broker to each of "+
    count+" distinct subscribers. Name each subscriber in its label. Payload on each delivery: Event copy. No extra hops for bindings or routing keys.");
  if(/\bmicrophone\b/i.test(prompt))hints.push("Use microphone for a capsule icon. Pressure moves its diaphragm. Its output to an analog preamp is an electrical audio voltage. Do not invent sampling rates or bit depths.");
  if(/\bpiezo\w*\b/i.test(prompt))hints.push("Distinguish charge from voltage. Describe a charge pulse or voltage pulse without giving unprovided measurements.");
  return hints.join(" ");
}

export function checkSubscribers(prompt:string,actors:Actor[],edges:Edge[],beats:{payload:string}[]){
  const count=subscriberCount(prompt);
  if(!count)return;
  const subscribers=actors.flatMap((a,i)=>/\bsubscriber\b/i.test(a.label)?[i]:[]);
  const delivered=(p:string)=>/\b(?:event|message|payload|publication|copy)\b/i.test(p) &&
    !/\b(?:binding|ack|receipt|subscription|filter|metadata|identifier|id|header)\b/i.test(p);
  const incoming=edges.filter(e=>subscribers.includes(e.to));
  if(subscribers.length!==count || incoming.length!==count ||
    new Set(incoming.map(e=>e.from)).size!==1 ||
    new Set(incoming.map(e=>e.to)).size!==count ||
    !edges.every((e,i)=>!subscribers.includes(e.to) || delivered(beats[i].payload)) ||
    !edges.some((e,i)=>e.to===incoming[0].from && delivered(beats[i].payload)))
    throw Error("Incomplete fan-out");
}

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
    // Multi-source graphs are checked against the sender inbox by verifyTransfers.
    if(goal && !seen.has(from))throw Error("Premature transfer");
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
