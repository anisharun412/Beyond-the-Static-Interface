import {semanticGraph,graphIssue} from "./semantic.ts";
import {z} from "zod";
import {validPath} from "./portal.ts";
import type {Stage} from "./index.ts";

const line=(n:number)=>z.string().min(1).max(n).regex(/^[^\r\n]+$/).regex(/\S/);
const id=z.string().regex(/^[a-zA-Z][\w-]{0,30}$/);
const paint=z.string().regex(/^#(?:[a-fA-F0-9]{3}|[a-fA-F0-9]{6})$/);
const x=z.number().min(0).max(480), y=z.number().min(0).max(240);
const width=z.number().positive().max(480), height=z.number().positive().max(240);
const stroke=z.number().min(.25).max(18);
const mark=z.union([
  z.tuple([z.literal("rect"),id,x,y,width,height,paint,z.number().min(0).max(120)]),
  z.tuple([z.literal("circle"),id,x,y,z.number().positive().max(120),paint]),
  z.tuple([z.literal("text"),id,x,y,line(72),paint,z.number().min(7).max(48)]),
  // A changing readout also carries an immutable, visible role.
  z.tuple([z.literal("text"),id,x,y,line(72),paint,z.number().min(7).max(48),line(32)]),
  z.tuple([z.literal("line"),id,x,y,x,y,paint,stroke]),
  z.tuple([z.literal("path"),id,z.string().min(1).max(720),paint,z.number().min(0).max(18)]),
]);
const point=z.tuple([
  z.number().min(-480).max(480),z.number().min(-240).max(240),
  z.number().min(-1080).max(1080),z.number().min(.1).max(4),z.number().min(0).max(1)
]);
const samples={frame:z.number().int().min(0).max(7),points:z.array(point).length(13)};
const track=z.union([
  z.strictObject({...samples,id}),
  z.strictObject({...samples,members:z.array(id).min(2).max(80),pivot:z.tuple([x,y])})
]);
export const studioProps=z.strictObject({
  semantic:semanticGraph.optional(),
  title:line(80),background:paint,
  finish:z.enum(["alloy","luminous","section","flat"]).optional(),
  tracks:z.array(track).max(48).optional(),
  steps:z.array(line(240)).min(2).max(8),
  frames:z.array(z.array(mark).min(1).max(80)).min(2).max(8)
});
export type Studio=z.infer<typeof studioProps>;
export type Mark=Studio["frames"][number][number];

type Identity={kind:Mark[0];label?:string;role?:string};
const normalize=(s:string)=>s.normalize("NFKC").trim().replace(/\s+/gu," ");
function identity(m:Mark):Identity{
  return m[0]==="text"?{kind:"text",label:normalize(m[4]),role:m[7]}:{kind:m[0]};
}

// Array order, position and color can all change legitimately. A cycle of
// relabelings (including a two-way exchange) loses the previous referents.
// Remember the last appearance across an intervening step without the mark.
function identityIssue(before:Map<string,Identity>,frame:Mark[]){
  const changes=new Map<string,Set<string>>();
  for(const mark of frame){
    const key=mark[1],old=before.get(key),next=identity(mark);
    if(next.role!==undefined && (next.role.trim()!==next.role ||
       mark[0]!=="text" || !mark[4].startsWith(next.role+" ") || !mark[4].slice(next.role.length).trim()))
      return "Include the stable readout name before its value on "+key+".";
    if(!old)continue;
    if(old.kind!==next.kind || old.role!==next.role)
      return "Keep the original shape and readout role for "+key+". Use a new id for a new part.";
    if(old.label && next.label && !old.role && old.label!==next.label){
      const targets=changes.get(old.label)??new Set<string>();
      targets.add(next.label);
      changes.set(old.label,targets);
    }
  }
  const active=new Set<string>(),done=new Set<string>();
  function cycle(label:string):boolean{
    if(active.has(label))return true;
    if(done.has(label))return false;
    active.add(label);
    for(const next of changes.get(label)??[])if(cycle(next))return true;
    active.delete(label);
    done.add(label);
    return false;
  }
  for(const label of changes.keys())if(cycle(label))
    return "Label identifiers exchanged. Move the original ids with their labels. Use readout(id,x,y,role,value,color,size) for changing values.";
}

export function preservesStudioIdentity(previous:unknown,next:Studio){
  const prior=studioProps.safeParse(previous);
  if(!prior.success)return false;
  if(prior.data.semantic){
    const a=prior.data.semantic,b=next.semantic;
    if(!b || a.mode!==b.mode || a.plan.parts.length!==b.plan.parts.length ||
       a.plan.parts.some(p=>!b.plan.parts.some(q=>p.id===q.id && p.label===q.label && p.role===q.role)))return false;
  }
  const last=new Map<string,Identity>();
  for(const [i,frame] of next.frames.entries()){
    for(const mark of prior.data.frames[i]??[])last.set(mark[1],identity(mark));
    if(identityIssue(last,frame))return false;
  }
  return true;
}

const textWidth=(s:string,size:number)=>[...s].reduce((n,c)=>n+(/[^\x00-\x7f]/.test(c)?1:.56),0)*size;

// Run only on fresh proposals. Snapshots always replay verbatim. Respect
// labels contained in a panel, but move free captions off small data marks.
export function prepareStudio(input:unknown){
  const parsed=studioProps.safeParse(input);
  if(!parsed.success)return checkStudio(input);
  const data=parsed.data;
  for(const [index,frame] of data.frames.entries()){
    const boxes=frame.flatMap(m=>{
      if(m[0]==="rect")return [{left:m[2],top:m[3],right:m[2]+m[4],bottom:m[3]+m[5]}];
      if(m[0]==="circle")return [{left:m[2]-m[4],top:m[3]-m[4],right:m[2]+m[4],bottom:m[3]+m[4]}];
      return [];
    });
    boxes.reverse();
    const labels=frame.filter(m=>m[0]==="text");
    for(const m of labels){
      if(data.tracks?.some(t=>t.frame===index && ("id" in t?t.id===m[1]:t.members.includes(m[1]))))continue;
      const w=textWidth(m[4],m[6])/2,h=m[6]/2;
      // A near-edge label may use its left or right edge as the anchor.
      // Only nudge static labels by a small distance. The final pass still
      // checks overlap, readability and bounds before admitting this frame.
      const left=Math.max(w+1,Math.min(479-w,m[2]));
      const top=Math.max(h+1,Math.min(239-h,m[3]));
      if(w<239 && Math.hypot(left-m[2],top-m[3])<=20){
        m[2]=left;
        m[3]=top;
      }
      // Centered SVG text is often authored with a baseline offset. If its
      // anchor is already inside a sufficiently large shape, fit it there
      // before considering an external caption. Prefer the topmost panel.
      const panel=boxes.find(b=>b.left<=m[2] && m[2]<=b.right && b.top<=m[3] && m[3]<=b.bottom &&
        b.right-b.left>=2*w+2 && b.bottom-b.top>=2*h+2);
      if(panel){
        const x=Math.max(panel.left+w+1,Math.min(panel.right-w-1,m[2]));
        const y=Math.max(panel.top+h+1,Math.min(panel.bottom-h-1,m[3]));
        m[2]=x;
        m[3]=y;
        continue;
      }
      const contains=(x:number,y:number)=>boxes.some(b=>b.left<=x-w && b.right>=x+w && b.top<=y-h && b.bottom>=y+h);
      const intersects=(x:number,y:number)=>boxes.some(b=>b.left<x+w+1 && b.right>x-w-1 && b.top<y+h+1 && b.bottom>y-h-1);
      if(contains(m[2],m[3]) || !intersects(m[2],m[3]))continue;
      search: for(let d=2;d<=36;d+=2){
        for(const [x,y] of [[m[2],m[3]-d],[m[2],m[3]+d],[m[2]-d,m[3]],[m[2]+d,m[3]]]){
          if(x<w+1 || y<h+1 || x+w>479 || y+h>239 || intersects(x,y))continue;
          if(labels.some(other=>other!==m && Math.abs(x-other[2])<w+textWidth(other[4],other[6])/2+1 &&
            Math.abs(y-other[3])<h+other[6]/2+1))continue;
          m[2]=x;m[3]=y;
          break search;
        }
      }
    }
  }
  return checkStudio(data);
}

export function checkStudio(input:unknown):{error:string}|{data:Studio}{
  const result=studioProps.safeParse(input);
  if(!result.success)return {error:"Check drawing fields at "+result.error.issues[0].path.join(".")+". Use hex colors and the exact helper arguments."};
  const d=result.data;
  if(d.semantic){
    const error=graphIssue(d.semantic,d.frames);
    if(error)return {error};
  }
  if(d.frames.length!==d.steps.length || new TextEncoder().encode(JSON.stringify(d)).length>24576)
    return {error:"Use one drawing per caption and under 24 KiB total."};
  const animated=new Set<string>();
  for(const track of d.tracks??[]){
    for(const id of "id" in track?[track.id]:track.members){
      const key=track.frame+"/"+("id" in track?"part/":"group/")+id;
      if(animated.has(key) || !d.frames[track.frame]?.some(m=>m[1]===id))
        return {error:"Give each motion a unique, existing mark in that step. Each mark may have one group and one individual motion."};
      animated.add(key);
    }
  }
  const previous=new Map<string,Identity>();
  let varied=false;
  for(const [i,frame] of d.frames.entries()){
    const seen=new Set<string>();
    const labels:{x:number;y:number;w:number;h:number}[]=[];
    for(const m of frame){
      const [kind,key]=m;
      const fail=(why:string)=>({error:"Frame "+(i+1)+", mark "+key+". "+why});
      if(seen.has(key))
        return fail("Use unique ids within a frame and keep each id's shape type stable.");
      seen.add(key);
      if(kind==="rect" && (m[2]+m[4]>480 || m[3]+m[5]>240) ||
        kind==="circle" && (m[4]>Math.min(m[2],480-m[2],m[3],240-m[3])))
        return fail("Keep the entire shape inside 480 by 240.");
      if(kind==="path" && !validPath(m[2]))return fail("Use a valid SVG path.");
      if(kind==="text"){
        const w=textWidth(m[4],m[6]);
        const h=m[6];
        if(m[2]<w/2 || m[2]+w/2>480 || m[3]<h/2 || m[3]+h/2>240)
          return fail("Shorten or move the centered text inside the drawing.");
        if(labels.some(l=>Math.abs(l.x-m[2])<(w+l.w)*.45 && Math.abs(l.y-m[3])<(h+l.h)*.46))
          return fail("Separate overlapping text.");
        labels.push({x:m[2],y:m[3],w,h});
      }
    }
    const issue=identityIssue(previous,frame);
    if(issue)return {error:"Frame "+(i+1)+". "+issue};
    for(const m of frame)previous.set(m[1],identity(m));
    if(i && JSON.stringify(frame)!==JSON.stringify(d.frames[i-1]))varied=true;
  }
  if(!varied && !d.tracks?.some(t=>t.points.some(p=>p.some((v,j)=>v!==t.points[0][j]))))return {error:"Use i to change the drawing across steps."};
  return {data:d};
}

export function resolveStudio(input:unknown):Stage|undefined{
  const result=checkStudio(input);
  if("error" in result)return;
  const studio=result.data;
  return {title:studio.title,background:studio.background,studio,
    actors:[{id:"canvas",label:studio.title}],
    cues:studio.steps.map(caption=>({caption,rows:[["canvas"]]}))};
}

export function studioRegions(stage:Stage){
  const s=stage.studio!;
  return [{id:"title",role:"heading",text:s.title},...s.frames.flatMap((frame,i)=>[
    {id:"cue-"+i,role:"paragraph",text:s.steps[i]},
    ...frame.map(m=>({id:"cue-"+i+"-"+m[1],role:"button",
      text:"Step "+(i+1)+" · "+m[1]+(m[0]==="text"?" · "+m[4]:"")+" · "+s.steps[i]}))
  ])];
}
