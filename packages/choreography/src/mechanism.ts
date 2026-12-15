import type {Rect} from "@ls/protocol";

type Part={id:string;parent?:string;after?:string;motion?:string};
export type Drawing={designHash:string;design?:{version:number;parts:readonly Part[]}};
type ObjectView={id:string;causeOf?:string;figure?:Drawing;rect:Rect;contentVersion?:string};
export type PartTrack={id:string;start:number;end:number;motion:string};
export type ObjectTrack={id:string;start:number;end:number;parts:PartTrack[]};
export type Transfer={from:string;to:string;start:number;end:number;x1:number;y1:number;x2:number;y2:number};
export type Mechanism={objects:ObjectTrack[];links:Transfer[];duration:number;key:string};

function segment(a:Rect,b:Rect){
  const x=a.x+a.w/2,y=a.y+a.h/2;
  const dx=b.x+b.w/2-x,dy=b.y+b.h/2-y;
  const edge=(r:Rect)=>Math.min(dx?r.w/2/Math.abs(dx):Infinity,dy?r.h/2/Math.abs(dy):Infinity);
  const begin=edge(a),finish=1-edge(b);
  if(begin>=finish)return;
  return {x1:x+begin*dx,y1:y+begin*dy,x2:x+finish*dx,y2:y+finish*dy};
}

// The outer admission animation settles first. This finite explanation can
// then pause without blocking the host's receipt or its next display fence.
export function compileMechanism(next:readonly ObjectView[]):Mechanism|undefined{
  const drawings=next.filter(n=>n.figure?.design);
  const linked=new Set(drawings.filter(n=>n.figure!.design!.version===2).map(n=>n.id));
  if(!linked.size)return;
  // Older independent drawings remain still. Include a static predecessor
  // or receiver only when it participates in an articulated chain.
  for(let size=0;size!==linked.size;){
    size=linked.size;
    for(const n of drawings)if(n.causeOf && (linked.has(n.id)||linked.has(n.causeOf))){
      linked.add(n.id);
      linked.add(n.causeOf);
    }
  }
  const nodes=drawings.filter(n=>linked.has(n.id)).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const byId=new Map(nodes.map(n=>[n.id,n]));
  const scheduled=new Map<string,ObjectTrack>();
  const links:Transfer[]=[];
  const visiting=new Set<string>();
  function schedule(node:ObjectView):ObjectTrack{
    const prior=scheduled.get(node.id);
    if(prior)return prior;
    if(visiting.has(node.id))throw Error("Cyclic illustration causes");
    visiting.add(node.id);
    const source=node.causeOf && byId.get(node.causeOf);
    let start=0;
    if(source){
      const launch=schedule(source).end;
      start=launch+850;
      const points=segment(source.rect,node.rect);
      if(points)links.push({from:source.id,to:node.id,start:launch,end:start,...points});
    }
    const parts:PartTrack[]=[];
    const ends=new Map<string,number>();
    const design=node.figure!.design!;
    for(const p of design.parts){
      const onset=p.after?ends.get(p.after):start;
      if(onset===undefined)throw Error("Unknown part predecessor");
      const motion=p.motion??(p.after?"glow":"still");
      const length=motion==="still"?0:motion==="spin"||motion==="reverse"?2400:
        motion==="swing"?1900:motion==="flow"?1800:1400;
      const end=onset+length;
      parts.push({id:p.id,start:onset,end,motion});
      ends.set(p.id,end);
    }
    const result={id:node.id,start,end:Math.max(start+1000,...ends.values()),parts};
    visiting.delete(node.id);
    scheduled.set(node.id,result);
    return result;
  }
  const objects=nodes.map(schedule);
  const key=nodes.map(n=>[n.id,n.contentVersion??n.figure!.designHash,n.causeOf??""].join("/")).join("|");
  return {objects,links,key,duration:Math.max(...objects.map(n=>n.end))};
}

export function samplePart(track:PartTrack,time:number){
  const progress=track.end===track.start?1:Math.min(1,Math.max(0,(time-track.start)/(track.end-track.start)));
  const active=progress>0 && progress<1;
  const envelope=active?Math.sin(Math.PI*progress)**2:0;
  const turn=progress*progress*(3-2*progress);
  const cycle=active?Math.sin(2*Math.PI*progress):0;
  const motion=track.motion;
  const transform=!active?"none":
    motion==="spin"||motion==="reverse"?"rotate("+(motion==="spin"?360:-360)*turn+"deg)":
    motion==="swing"?"rotate("+cycle*22+"deg)":
    motion==="lift"?"translateY("+(-envelope*18)+"%)":
    motion==="press"?"translateY("+envelope*15+"%)":
    motion==="pulse"?"scale("+(1+envelope*.12)+")":"none";
  return {active,progress,transform,glow:motion==="glow"?envelope:0,
    flow:motion==="flow" && active?1-turn:0};
}
