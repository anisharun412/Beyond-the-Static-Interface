export class AssemblyError extends Error {}
type Body={id:string;label?:string;turn?:{angles:number[]}};
const plain=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();

// Compare only explicit, uniquely attributable claims with the motion
// entering that cue. In the opening still use the first outgoing turn.
export function reviewAssembly(actors:Body[],steps:string[],prompt:string,flow:boolean,coupled=false){
  const shafts=actors.filter(a=>a.turn);
  if(!shafts.length)return;
  const names=new Map<string,Body|null>();
  for(const a of actors)for(const name of [a.id,a.label,flow && a.id==="rotor"?"impeller":"",
    coupled && a.id==="driver"?"input":"",coupled && a.id==="driven"?"output":""]){
    if(!name)continue;
    const key=plain(name);
    if(key)names.set(key,names.has(key) && names.get(key)!==a?null:a);
  }
  if(flow){
    const angles=shafts.find(a=>a.id==="rotor")!.turn!.angles;
    const sign=Math.sign(angles.at(-1)!-angles[0]);
    if(angles.some((n,i)=>i && (n-angles[i-1])*sign<0) || !sign)
      throw new AssemblyError("Keep the impeller turning in one direction throughout forward discharge.");
  }
  for(const [i,line] of steps.entries()){
    if(/\b(?:if|would|could|might|not|never|behind|opposite side|rear view|assuming|assume)\b/i.test(line))continue;
    const cue=plain(line);
    for(const match of cue.matchAll(/\b(?:rotates?|spins?|turns?) (?:now )?((?:counter ?|anti ?)?clockwise|cw|ccw|faster|slower)\b/g)){
      const subject=" "+cue.slice(0,match.index).trim();
      const key=[...names.keys()].filter(k=>subject.endsWith(" "+k) ||
        (coupled && subject.replace(/ (wheel|pulley|shaft)$/,"").endsWith(" "+k))).sort((a,b)=>b.length-a.length)[0];
      const angles=names.get(key)?.turn?.angles;
      if(!angles || angles.length!==steps.length)continue;
      const end=Math.max(i,1);
      if(match[1]==="faster" || match[1]==="slower"){
        if(!coupled || shafts.length!==2)continue;
        // An explicit comparison with the other shaft is different from
        // acceleration relative to an earlier cue.
        const tail=cue.slice(match.index!+match[0].length);
        const other=shafts.find(a=>a!==names.get(key))!;
        const peer=/^ than (?:the )?(.+)$/.exec(tail)?.[1];
        if(!peer || ![...names].some(([k,a])=>a===other && (peer===k || peer.startsWith(k+" "))))continue;
        const speed=(values:number[])=>Math.abs(values[end]-values[end-1]);
        const delta=speed(angles)-speed(other.turn!.angles);
        if((match[1]==="faster"?delta:-delta)<=1e-6)
          throw new AssemblyError("Correct the relative shaft speeds at step "+(i+1)+". With equal rim speeds the smaller wheel turns faster.");
        continue;
      }
      const expected=/^(?:clockwise|cw)$/.test(match[1])?1:-1;
      if(Math.sign(angles[end]-angles[end-1])!==expected)
        throw new AssemblyError("Match the named shaft's rotation to the angle change at step "+(i+1)+". Positive angles turn clockwise.");
    }
    if(!flow)continue;
    const pressure=/\b(?:(?:ambient|atmospheric) pressure|\d+(?:\.\d+)?\s*(?:[kmg]?pa|psi|bar|atm))\b/gi;
    const supplied=new Set(Array.from(prompt.matchAll(pressure),m=>plain(m[0])));
    if(Array.from(line.matchAll(pressure)).some(m=>!supplied.has(plain(m[0]))))
      throw new AssemblyError("Remove unstated pressure conditions. Explain relative changes in velocity and static pressure.");
    if(/\b(?:volute|diffuser|expanding passage)\b/i.test(line) &&
      /\b(?:volute|diffuser|expanding passage) (?:increases (?:the )?(?:speed|velocity)|accelerates (?:the )?(?:fluid|water|flow))\b|\b(?:speed|velocity) (?:rises|increases) in (?:the )?(?:volute|diffuser)\b/i.test(line))
      throw new AssemblyError("Distinguish acceleration in the impeller from pressure recovery as flow slows in the expanding passage.");
  }
}
