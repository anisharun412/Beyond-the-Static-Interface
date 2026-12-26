import {walkPaint} from "./spatial-constraints.ts";
import type {Solid} from "./scene-relations.ts";

export type Side="top"|"bottom"|"left"|"right";
export function axes(side:Side){
  const n=side==="top" || side==="bottom"?1:0;
  return {n,t:1-n,sign:side==="top" || side==="left"?1:-1};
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

// Signed directional separation, including concave faces. For two
// translating segments the gap is affine over the common tangent
// interval. Its minimum occurs at an interval end, at a cue boundary
// or when two projected endpoints exchange order during the sweep.
export function surfaceGap(actor:Solid,target:Solid,side:Side){
  const a=edges(actor,side),b=edges(target,side),{n,t,sign}=axes(side);
  if(!a.length || !b.length || a.length*b.length>48000)
    throw Error("Use two filled, simpler contours for surface contact");
  return (i:number,j=i)=>{
    let min=Infinity;
    const dx=(k:number)=>actor.boxes[k][t]-target.boxes[k][t];
    const dy=(k:number)=>sign*(actor.boxes[k][n]-target.boxes[k][n]);
    const x=dx(i),y=dy(i),vx=dx(j)-x,vy=dy(j)-y;
    for(const s of a)for(const f of b){
      if(s.l+x+Math.min(0,vx)>f.r+epsilon || s.r+x+Math.max(0,vx)<f.l-epsilon)continue;
      const evaluate=(u:number)=>{
        if(u<0 || u>1)return;
        const shift=x+u*vx,l=Math.max(s.l+shift,f.l),r=Math.min(s.r+shift,f.r);
        if(l>r+epsilon)return;
        const gap=(z:number)=>height(f,z,false)-height(s,z-shift,true)-y-u*vy;
        min=Math.min(min,gap(l),gap(r));
      };
      evaluate(0);
      if(i===j)continue;
      evaluate(1);
      if(Math.abs(vx)>epsilon){
        evaluate((f.l-s.l-x)/vx);evaluate((f.r-s.l-x)/vx);
        evaluate((f.l-s.r-x)/vx);evaluate((f.r-s.r-x)/vx);
      }
    }
    return min;
  };
}
