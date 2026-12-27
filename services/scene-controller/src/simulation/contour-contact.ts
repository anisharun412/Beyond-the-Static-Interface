import {walkPaint} from "./spatial-constraints.ts";
import type {Solid} from "./scene-relations.ts";

export type Side="top"|"bottom"|"left"|"right";
export function axes(side:Side){
  const n:0|1=side==="top" || side==="bottom"?1:0;
  return {n,t:1-n,sign:side==="top" || side==="left"?1:-1} as const;
}
type Edge={l:number;r:number;a:number;b:number};
const epsilon=1e-7;

// Project onto a tangent and an inward normal. Only filled material
// participates. Stroke-only decoration cannot certify a physical seat.
function edges(body:Solid,side:Side){
  const {t,n,sign}=axes(side);
  const result:Edge[]=[];
  const u=body.box[t+2]/100,v=body.box[n+2]*sign/100;
  walkPaint(body,(x,y,p,q,stroke)=>{
    if(stroke || x===p && y===q)return;
    const l=(t?y:x)*u,r=(t?q:p)*u,a=(n?y:x)*v,b=(n?q:p)*v;
    result.push(l<=r?{l,r,a,b}:{l:r,r:l,a:b,b:a});
  });
  return result;
}
function height(e:Edge,x:number,upper:boolean){
  if(e.r-e.l<epsilon)return upper?Math.max(e.a,e.b):Math.min(e.a,e.b);
  return e.a+(e.b-e.a)*Math.max(0,Math.min(1,(x-e.l)/(e.r-e.l)));
}

// A filled edge strictly behind a face over its entire projected interval
// cannot set the contact gap. Both heights are affine, so checking both
// ends proves this for all x and all rigid translations. Limit the search
// to early structural faces, regardless of the number of decorative paths.
function exposed(edges:Edge[],upper:boolean){
  const faces=edges.slice(0,16).filter(f=>f.r-f.l>=epsilon);
  const sign=upper?1:-1;
  return edges.filter(e=>!faces.some(f=>f!==e && f.l<=e.l && f.r>=e.r &&
    sign*(height(f,e.l,upper)-e.a)>epsilon && sign*(height(f,e.r,upper)-e.b)>epsilon));
}

// Both contours are already expressed in the same drawing coordinates.
// Without tangential travel only simultaneously active intervals can touch.
// Count those pairs, so several rounded corners don't exhaust the sweep
// budget simply because their distant edges have many subdivisions.
export function stationaryGap(actor:Solid,target:Solid,side:Side){
  const events=[actor,target].flatMap((body,index)=>edges(body,side).map(e=>({index,e})));
  if(events.length>8192)throw Error("Too many contour edges");
  const active:Edge[][]=[[],[]];
  let pairs=0,gap=Infinity;
  for(const {index,e} of events.sort((a,b)=>a.e.l-b.e.l)){
    const other=1-index;
    active[other]=active[other].filter(f=>f.r>=e.l);
    for(const f of active[other]){
      if(++pairs>48000)throw Error("Too many overlapping contour edges");
      const a=index===0?e:f,b=index===0?f:e;
      const right=Math.min(a.r,b.r);
      gap=Math.min(gap,height(b,e.l,false)-height(a,e.l,true),
        height(b,right,false)-height(a,right,true));
    }
    active[index].push(e);
  }
  return gap;
}

// Signed directional separation, including concave faces. For two
// translating segments the gap is affine over the common tangent
// interval. Its minimum occurs at an interval end, at a cue boundary
// or when two projected endpoints exchange order during the sweep.
export function surfaceGap(actor:Solid,target:Solid,side:Side){
  const {n,t,sign}=axes(side);
  let a=edges(actor,side),b=edges(target,side);
  if(a.length*b.length>48000){
    a=exposed(a,true);
    b=exposed(b,false);
  }
  if(!a.length || !b.length || a.length*b.length>48000)
    throw Error("Use two filled, simpler contours for surface contact");
  return (i:number,j=i,requireContact=false)=>{
    let min=Infinity;
    const contact:[number,number][]=[];
    const dx=(k:number)=>actor.boxes[k][t]-target.boxes[k][t];
    const dy=(k:number)=>sign*(actor.boxes[k][n]-target.boxes[k][n]);
    const x=dx(i),y=dy(i),vx=dx(j)-x,vy=dy(j)-y;
    for(const s of a)for(const f of b){
      if(s.l+x+Math.min(0,vx)>f.r+epsilon || s.r+x+Math.max(0,vx)<f.l-epsilon)continue;
      const evaluate=(u:number)=>{
        if(u<0 || u>1)return Infinity;
        const shift=x+u*vx,l=Math.max(s.l+shift,f.l),r=Math.min(s.r+shift,f.r);
        if(l>r+epsilon)return Infinity;
        const gap=(z:number)=>height(f,z,false)-height(s,z-shift,true)-y-u*vy;
        const g=Math.min(gap(l),gap(r));
        min=Math.min(min,g);
        return g;
      };
      // Between consecutive endpoint exchanges, the minimum is affine:
      // the slope difference fixes which side of the overlap is lower.
      // Intersect with the contact tolerance and union witnesses from
      // all edge pairs, allowing contact to pass from one facet to another.
      if(requireContact){
        const stops=[0,1];
        if(Math.abs(vx)>epsilon)for(const p of [s.l,s.r])for(const q of [f.l,f.r]){
          const u=(q-p-x)/vx;
          if(u>0 && u<1)stops.push(u);
        }
        stops.sort((a,b)=>a-b);
        let prev=stops[0],start=evaluate(prev)-.025;
        for(const u of stops.slice(1)){
          const end=evaluate(u)-.025;
          if(u>prev && Number.isFinite(start+end) && Math.min(start,end)<=0){
            const split=prev+(u-prev)*start/(start-end);
            contact.push([start<=0?prev:split,end<=0?u:split]);
          }
          prev=u;start=end;
        }
        continue;
      }
      evaluate(0);
      if(i===j)continue;
      evaluate(1);
      if(Math.abs(vx)>epsilon){
        evaluate((f.l-s.l-x)/vx);evaluate((f.r-s.l-x)/vx);
        evaluate((f.l-s.r-x)/vx);evaluate((f.r-s.r-x)/vx);
      }
    }
    if(requireContact && min>=-.025){
      let covered=0;
      for(const [from,to] of contact.sort((a,b)=>a[0]-b[0])){
        if(from>covered+epsilon)break;
        covered=Math.max(covered,to);
      }
      if(covered<1-epsilon)return Infinity;
    }
    return min;
  };
}
