import type {Rect} from "@ls/protocol";
import {crossing} from "./clearance.ts";

type Point = {x:number;y:number};
export type SignalPath = {points:Point[]; length:number; radius:number; source:Point; target:Point};
export type Field = {viewport?:{w:number;h:number}; exclusions?:readonly Rect[]};

const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const expand=(r:Rect,p:number)=>({x:r.x-p,y:r.y-p,w:r.w+2*p,h:r.h+2*p});
function ports({x,y,w,h}:Rect){
  return [{x:x+w,y:y+h/2},{x:x+w/2,y},{x,y:y+h/2},{x:x+w/2,y:y+h}];
}
const corners=({x,y,w,h}:Rect)=>[{x,y},{x:x+w,y},{x,y:y+h},{x:x+w,y:y+h}];
const dot=(p:Point)=>({...p,w:0,h:0});

// Visibility graph on inflated obstacles. All four docking faces compete,
// so a blocked face can hand off around the back of the drawing instead.
function findPath(a:Rect,b:Rect,walls:Rect[],margin:number,viewport?:Field["viewport"]){
  const obstacles=[a,b,...walls].map(r=>expand(r,margin));
  const candidates=[...ports(obstacles[0]),...ports(obstacles[1]),...obstacles.flatMap(corners)];
  const valid=candidates.map(p=>(!viewport || (p.x>=margin && p.y>=margin &&
    p.x<=viewport.w-margin && p.y<=viewport.h-margin)) &&
    !obstacles.some(r=>crossing(dot(p),dot(p),r,r)));
  const costs=candidates.map((_,i)=>i<4 && valid[i]?0:Infinity);
  const prev=candidates.map(()=>-1);
  const visited=new Set<number>();
  while(true){
    let best=-1;
    for(let i=0;i<costs.length;i++){
      if(!visited.has(i) && costs[i]<(best<0?Infinity:costs[best]))best=i;
    }
    if(best<0)return;
    if(best>=4 && best<8){
      const points:Point[]=[];
      let first=best;
      for(let i=best;i>=0;i=prev[i]){
        first=i;
        points.unshift(candidates[i]);
      }
      // Finish normal to the receiving face even when the last segment
      // runs alongside it. These stubs stay inside the endpoint markers.
      return {points,length:costs[best],radius:margin-1,
        source:ports(expand(a,1))[first],target:ports(expand(b,1))[best-4]};
    }
    visited.add(best);
    const start=candidates[best],from=dot(start);
    for(let i=4;i<candidates.length;i++){
      if(!valid[i] || visited.has(i))continue;
      const end=candidates[i],cost=costs[best]+distance(start,end);
      if(cost>=costs[i])continue;
      const to=dot(end);
      if(obstacles.some(r=>crossing(from,to,r,r)))continue;
      costs[i]=cost;
      prev[i]=best;
    }
  }
}

export function routeSignal(a:Rect,b:Rect,others:Rect[],field:Field):SignalPath|undefined{
  const walls=[...others,...(field.exclusions??[])].sort((u,v)=>u.x-v.x || u.y-v.y || u.w-v.w || u.h-v.h);
  // Reserve one extra pixel for the signal stroke. Retry small corridors
  // with a smaller marker. Don't draw through content when no route fits.
  const gap=Math.hypot(Math.max(0,b.x-a.x-a.w,a.x-b.x-b.w),
    Math.max(0,b.y-a.y-a.h,a.y-b.y-b.h));
  const margins=[12,6,3];
  // A narrow slot between two neighbours should get a small direct
  // signal before considering a long journey round their outer edges.
  const direct=margins.filter(m=>gap>=2*m+4);
  for(const margin of [...direct,...margins.filter(m=>!direct.includes(m))]){
    const path=findPath(a,b,walls,margin,field.viewport);
    if(path && path.length>=4)return path;
  }
}

export function sampleSignal({points,length}:SignalPath,t:number){
  let remaining=Math.max(0,Math.min(1,t))*length;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],d=distance(a,b);
    if(remaining<=d && d>0){
      const ratio=remaining/d;
      return {x:a.x+(b.x-a.x)*ratio,y:a.y+(b.y-a.y)*ratio};
    }
    remaining-=d;
  }
  return points[points.length-1];
}
