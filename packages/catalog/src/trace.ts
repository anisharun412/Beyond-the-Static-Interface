import {z} from "zod";
import type {Stage} from "./index.ts";

const integer=z.number().int().min(-9999).max(9999);
const values=z.array(integer).min(1).max(12);
const line=(n:number)=>z.string().min(1).max(n).regex(/^[^\r\n]+$/).regex(/\S/);
const binding=z.strictObject({name:line(18),value:line(44)});
const example=z.strictObject({
  kind:z.literal("walkthrough"),code:z.array(line(100)).min(1).max(16),
  frames:z.array(z.strictObject({
    line:z.number().int().min(1).max(16),caption:line(220),
    variables:z.array(binding).min(1).max(8)
  })).min(2).max(16)
});
export const traceProps=z.strictObject({
  title:line(64),
  program:z.discriminatedUnion("kind",[
    z.strictObject({kind:z.literal("binary_search"),values,target:integer}),
    z.strictObject({kind:z.literal("two_sum"),values,target:integer}),
    z.strictObject({kind:z.literal("max_subarray"),values}),example
  ])
});
type Program=z.infer<typeof traceProps>["program"];
type Frame={
  line:number;caption:string;variables:{name:string;value:string}[];
  cursor?:number;range?:[number,number];match?:number[];entries?:[number,number][];
};
export type Trace={
  kind:Program["kind"];code:string[];values?:number[];target?:number;frames:Frame[];
};
const variables=(v:Record<string,string|number>)=>Object.entries(v).map(([name,value])=>({name,value:String(value)}));

// The agent selects a problem and its inputs. Only these local algorithms
// compute verified values. A general walkthrough is inert illustrative text.
function compile(p:Program):Trace|undefined{
  if(p.kind==="walkthrough"){
    if(p.frames.some(f=>f.line>p.code.length ||
      new Set(f.variables.map(v=>v.name)).size!==f.variables.length))return;
    return p;
  }
  const {kind,values:a}=p;
  const frames:Frame[]=[];
  if(kind==="binary_search"){
    if(a.some((n,i)=>i>0 && n<a[i-1]))return;
    const {target}=p;
    const code=["lo, hi = 0, len(a) - 1","while lo <= hi:","    mid = (lo + hi) // 2",
      "    if a[mid] == target: return mid","    if a[mid] < target: lo = mid + 1","    else: hi = mid - 1","return -1"];
    let lo=0,hi=a.length-1;
    while(lo<=hi){
      const mid=Math.floor((lo+hi)/2),x=a[mid];
      const step={cursor:mid,range:[lo,hi] as [number,number],variables:variables({lo,mid,hi})};
      frames.push({...step,line:3,caption:`Probe index ${mid}, halfway between ${lo} and ${hi}. The value is ${x}.`});
      if(x===target){
        frames.push({...step,line:4,match:[mid],caption:`${x} equals the target. Return index ${mid}.`});
        break;
      }
      const right=x<target;
      if(right)lo=mid+1;else hi=mid-1;
      frames.push({line:right?5:6,range:[lo,hi],variables:variables({lo,mid,hi}),
        caption:right?`${x} < ${target}. Everything through index ${mid} is too small. Move lo to ${lo}.`:
          `${x} > ${target}. Everything from index ${mid} onward is too large. Move hi to ${hi}.`});
    }
    if(lo>hi)frames.push({line:7,range:[lo,hi],variables:variables({lo,hi}),caption:"The interval is empty. Return −1."});
    return {kind,values:a,target,code,frames};
  }
  if(kind==="two_sum"){
    const {target}=p;
    const code=["seen = {}","for i, x in enumerate(a):","    need = target - x","    if need in seen:",
      "        return [seen[need], i]","    seen[x] = i","return []"];
    const seen=new Map<number,number>();
    for(const [i,x] of a.entries()){
      const need=target-x;
      const step={cursor:i,variables:variables({i,x,need})};
      frames.push({...step,entries:[...seen],line:3,caption:`Look for ${target} − (${x}) = ${need} among earlier values.`});
      const j=seen.get(need);
      if(j!==undefined){
        frames.push({...step,entries:[...seen],line:5,match:[j,i],
          caption:`Index ${j} holds ${need}. Together with ${x} it makes ${target}. Return [${j}, ${i}].`});
        break;
      }
      seen.set(x,i);
      frames.push({...step,line:6,entries:[...seen],caption:`No earlier ${need}. Store ${x} at index ${i} after checking, so an element cannot pair with itself.`});
    }
    if(!frames.at(-1)?.match)frames.push({line:7,entries:[...seen],variables:variables({result:"[]"}),caption:"No two distinct indices make the target."});
    return {kind,values:a,target,code,frames};
  }
  const code=["current = best = a[0]","for x in a[1:]:","    current = max(x, current + x)",
    "    best = max(best, current)","return best"];
  let current=a[0],best=current,start=0;
  let winner:[number,number]=[0,0];
  frames.push({line:1,cursor:0,range:[0,0],variables:variables({current,best}),caption:"Start with the first element. The subarray must be nonempty."});
  for(let i=1;i<a.length;i++){
    const x=a[i],restart=current<0;
    if(restart)start=i;
    current=restart?x:current+x;
    const range:[number,number]=[start,i];
    frames.push({line:3,cursor:i,range,variables:variables({x,current,best}),
      caption:restart?`The previous sum was negative. Restart at ${x}.`:`Extend the interval with ${x}. Its sum is now ${current}.`});
    if(current>best){best=current;winner=range;}
    frames.push({line:4,cursor:i,range,variables:variables({x,current,best}),caption:`The largest sum seen so far is ${best}.`});
  }
  frames.push({line:5,range:winner,match:a.map((_,i)=>i).filter(i=>i>=winner[0] && i<=winner[1]),
    variables:variables({best}),caption:`Indices ${winner[0]} through ${winner[1]} give the maximum sum, ${best}.`});
  return {kind,values:a,code,frames};
}

export function resolveTrace(input:unknown):Stage|undefined{
  const parsed=traceProps.safeParse(input);
  if(!parsed.success)return;
  const trace=compile(parsed.data.program);
  if(!trace)return;
  const actors=trace.code.map((label,i)=>({id:"line"+(i+1),label}));
  return {title:parsed.data.title,background:"#f5f8fc",trace,actors,
    cues:trace.frames.map(f=>({caption:f.caption,rows:[["line"+f.line]],focus:"line"+f.line}))};
}

export function traceRegions(stage:Stage){
  const t=stage.trace!;
  const regions=[{id:"title",role:"heading",text:stage.title}];
  t.frames.forEach((f,i)=>{
    const prefix="cue-"+i;
    regions.push({id:prefix,role:"paragraph",text:f.caption});
    const add=(id:string,text:string)=>regions.push({id:prefix+"-"+id,role:"button",text});
    add("line"+f.line,`Step ${i+1}, line ${f.line} · ${t.code[f.line-1]}`);
    t.values?.forEach((x,j)=>add("cell"+j,`Step ${i+1} · a[${j}] = ${x}`));
    f.variables.forEach(({name,value},j)=>add("var"+j,`Step ${i+1} · ${name} = ${value}`));
    f.entries?.forEach(([x,index],j)=>add("entry"+j,`Step ${i+1} · seen[${x}] = ${index}`));
  });
  return regions;
}
