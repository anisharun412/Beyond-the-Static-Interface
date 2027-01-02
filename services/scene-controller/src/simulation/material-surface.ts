import {round} from "./art.ts";
import {ContactError,contour,transformContour,type Contour} from "./compression.ts";
import {walkPaint} from "./spatial-constraints.ts";

type Axis="x"|"y";
const cross=(axis:Axis)=>axis==="x"?"y":"x";
const size=(c:Contour,axis:Axis)=>axis==="x"?c.w:c.h;

// Fit each instance separately so a taper changes the width of each band.
// Keep one mark identity and one subpath order for the entire timeline.
export function printDetail(host:Contour,mark:Contour,axis:Axis,copies?:number|null){
  if(copies==null || copies===1)return seatPaint(host,mark,axis);
  if(!mark.closed || mark.commands.length*copies>44)
    throw new ContactError("For copies use one short, closed motif.");
  const step=size(host,axis)/(copies+1);
  const scale=Math.min(1,.6*step/size(mark,axis));
  const paths=Array.from({length:copies},(_,i)=>{
    const offset=host[axis]+(i-(copies-1)/2)*step-mark[axis];
    return seatPaint(host,transformContour(mark,axis,offset,scale),axis).commands;
  });
  return contour(paths.flat());
}

// A full strip must lie inside paint, even across a shoulder or a notch.
// Intersect the edge projections over the entire axial interval of the
// marking. The central scan line determines which gaps are inside the fill.
export function seatPaint(host:Contour,mark:Contour,axis:Axis){
  const side=cross(axis),pad=1.25;
  const window=(c:Contour,k:Axis,lo:number,hi:number)=>{
    const length=size(c,k),room=hi-lo;
    if(room<.75)throw new ContactError("Leave more material around the painted detail.");
    const width=Math.min(room,length);
    const center=Math.max(lo+width/2,Math.min(hi-width/2,c[k]));
    return transformContour(c,k,center-c[k],length?width/length:1);
  };
  const half=size(host,axis)/2;
  if(Math.abs(mark[axis]-host[axis])>half+size(mark,axis)/2 ||
    Math.abs(mark[side]-host[side])>(size(host,side)+size(mark,side))/2)
    throw new ContactError("Place the painted detail over its parent material.");
  const fit=window(mark,axis,host[axis]-half+pad,host[axis]+half-pad);
  const at=fit[axis],radius=size(fit,axis)/2+.1;
  const blocks:number[][]=[],hits:number[]=[];
  walkPaint({parts:[{start:host.commands}]},(x,y,u,v)=>{
    let [a,b,c,d]=axis==="x"?[x,y,u,v]:[y,x,v,u];
    if(a>c)[a,b,c,d]=[c,d,a,b];
    if(a>at+radius || c<at-radius)return;
    const edge=(n:number)=>b+(d-b)*(n-a)/(c-a);
    if(a<=at && c>at)hits.push(edge(at));
    const l=a===c?b:edge(Math.max(a,at-radius)),r=a===c?d:edge(Math.min(c,at+radius));
    blocks.push([Math.min(l,r),Math.max(l,r)]);
  });
  blocks.sort((a,b)=>a[0]-b[0]);
  const gaps:number[][]=[];
  let high=-Infinity;
  for(const [lo,hi] of blocks){
    if(Number.isFinite(high) && lo-high>2*pad+.75 &&
      hits.filter(h=>h<(lo+high)/2).length%2)gaps.push([high+pad,lo-pad]);
    high=Math.max(high,hi);
  }
  const dist=([a,b]:number[])=>Math.max(0,a-fit[side],fit[side]-b);
  const best=gaps.sort((a,b)=>dist(a)-dist(b))[0];
  if(!best)throw new ContactError("Draw a shorter marking on an unbroken portion of the material.");
  return window(fit,side,best[0],best[1]);
}

// A qualitative transverse strain field. The ends are pinned, the middle
// bulges under compression and narrows under tension. Long straight edges
// need intermediate samples even at rest to keep tween topology identical.
export function deform(c:Contour,host:Contour,axis:Axis,ratio:number,response:number){
  if(!response)return c;
  const side=cross(axis),k=axis==="x"?0:1;
  const point=(p:number[])=>{
    const u=Math.min(1,Math.max(-1,2*(p[k]-host[axis])/size(host,axis)));
    const gain=response*(1/Math.sqrt(ratio)-1)*(1-u*u);
    const out=p.slice();
    out[1-k]=round(p[1-k]+(p[1-k]-host[side])*gain);
    return out;
  };
  const commands:Contour["commands"]=[];
  let first:number[]=[],last:number[]=[];
  for(const {verb,values} of c.commands){
    const end=verb==="Z"?first:values.slice(-2);
    if(verb==="M")first=end;
    if((verb==="L" || verb==="Z") && Math.abs(last[k]-end[k])>size(host,axis)*.085){
      // The displaced straight line is cubic. Solve its two controls
      // from the values at one and two thirds along the original edge.
      const sample=(t:number)=>point(last.map((a,i)=>a+(end[i]-a)*t));
      const a=point(last),b=point(end),p=sample(1/3),q=sample(2/3);
      const control=(i:number,rev:boolean)=>{
        const l=27*p[i]-8*a[i]-b[i],r=27*q[i]-a[i]-8*b[i];
        return round((rev?2*r-l:2*l-r)/18);
      };
      commands.push({verb:"C",values:[control(0,false),control(1,false),control(0,true),control(1,true),...b]});
      if(verb==="Z")commands.push({verb,values:[]});
    }else{
      const out:number[]=[];
      for(let i=0;i<values.length;i+=2)out.push(...point(values.slice(i,i+2)));
      commands.push({verb,values:out});
    }
    last=end;
  }
  const result=contour(commands);
  if(result.d.length>720)throw new ContactError("Simplify long edges or use uniform deformation for intricate folds.");
  return result;
}
