import type {Studio} from "@ls/catalog";
import type {z} from "zod";
import type {layers} from "./film-design.ts";
import {move,round} from "./art.ts";

type Layer=z.infer<typeof layers>[number];
type Point=[number,number];
export type Links={rolling?:boolean;transfer?:[string,string];flux?:string};

// Scope automatic links to unambiguous mechanisms. Never guess a signal
// from coordinates or bind a moving object to a similarly named layer.
export function bindLinks(groups:Layer[],links:Links){
  if(links.rolling){
    const bodies=groups.filter(g=>g.dx && !g.dy && g.parts.filter(p=>p.kind==="disc").length>=2);
    if(bodies.length!==1)throw Error("Expected one wheeled assembly");
    const body=bodies[0];
    body.restsOn??="rail";
    const edges=body.parts.filter(p=>p.kind==="disc" && p.box).map(p=>{
      const [,y,w,h]=p.box!;
      return y+h/2+Math.min(w,h)/2;
    });
    const base=Math.max(...edges);
    if(edges.filter(v=>v===base).length<2 ||
      body.parts.some(p=>p.kind==="rect" && p.box && p.box[1]+p.box[3]>base))
      throw Error("Wheel contact points disagree");
  }
  if(!links.transfer)return;
  const [source,target]=links.transfer;
  const vessels=[source,target].map(key=>{
    const parts=groups.flatMap(g=>g.dx || g.dy?[]:g.parts.filter(p=>
      (p.kind==="column" || p.kind==="level") && (p.signal??g.signal)===key));
    if(parts.length!==1 || !parts[0].box)throw Error("Expected a unique stationary volume");
    return parts[0].box;
  });
  const [a,b]=vessels;
  const forward=a[0]+a[2]<=b[0];
  if(!forward && b[0]+b[2]>a[0])return;
  const start=forward?a[0]+a[2]:a[0],end=forward?b[0]:b[0]+b[2];
  if(Math.abs(start-end)<12)return;
  const routes=groups.flatMap(g=>g.parts.filter(p=>p.kind==="flow"));
  if(routes.length>1)throw Error("Ambiguous transfer route");
  const route=routes[0];
  if(!route){
    // An omitted conduit can be derived from the two bound ports.
    // Do not superimpose it on a competing trajectory.
    if(groups.length===12 || groups.some(g=>g.id==="conduit" || g.parts.some(p=>p.kind==="travel")))
      throw Error("Expected a single conduit");
    const y=a[1]+a[3]/2,v=b[1]+b[3]/2,x=(start+end)/2;
    const bend=y===v?"":" L"+x+" "+y+" L"+x+" "+v;
    groups.push({id:"conduit",parts:[{kind:"flow",color:"#ffe299",signal:target,
      path:"M"+start+" "+y+bend+" L"+end+" "+v}]});
    return;
  }
  if(!route.path || route.signal && ![source,target].includes(route.signal))throw Error("Invalid flow");
  const pts=routePoints(route.path,route.size||6);
  if((pts[0][0]>pts.at(-1)![0])===forward)pts.reverse();
  // Retain all interior bends, place each end on the corresponding vessel.
  const anchor=(p:Point,x:number,box:number[])=>{
    p[0]=x;
    p[1]=Math.max(box[1],Math.min(p[1],box[1]+box[3]));
  };
  anchor(pts[0],start,a);
  anchor(pts.at(-1)!,end,b);
  const unique=pts.filter(([x,y],i)=>!i || x!==pts[i-1][0] || y!==pts[i-1][1]);
  route.path=unique.map(([x,y],i)=>(i?"L":"M")+x+" "+y).join(" ");
  route.signal=target;
}

// A surface is the top edge of the first part in a fixed layer. Translate
// the entire rigid group, never just its wheels. Both extrema must be
// supported. Linear interpolation then preserves contact between samples.
export function seatGroup(group:Layer,all:Layer[]){
  if(!group.restsOn)return;
  const support=all.find(g=>g.id===group.restsOn);
  if(!support || support===group || support.dx || support.dy || support.restsOn || group.dy)
    throw Error("Expected a stationary horizontal support");
  const surface=support.parts[0];
  if(!surface.box || !["line","rect"].includes(surface.kind))throw Error("Invalid support");
  const [x,y,w,h]=surface.box;
  const line=surface.kind==="line";
  if(line && h!==y)throw Error("Inclined support");
  const top=line?y-(surface.size||2)/2:y;
  const left=Math.min(x,line?w:x+w),right=Math.max(x,line?w:x+w);
  const feet=group.parts.flatMap(p=>{
    if(!p.box || (p.kind!=="rect" && p.kind!=="disc"))return [];
    const [a,b,c,d]=p.box;
    const r=Math.min(c,d)/2;
    return [p.kind==="disc"?{lo:a+c/2,hi:a+c/2,bottom:b+d/2+r}:{lo:a,hi:a+c,bottom:b+d}];
  });
  if(!feet.length)throw Error("No contact geometry");
  const bottom=Math.max(...feet.map(v=>v.bottom));
  const touching=feet.filter(v=>v.bottom===bottom);
  const lo=Math.min(...touching.map(v=>v.lo)),hi=Math.max(...touching.map(v=>v.hi));
  const dx=group.dx??0;
  const min=left-lo-Math.min(0,dx),max=right-hi-Math.max(0,dx);
  if(min>max)throw Error("Travel exceeds support");
  const tx=Math.max(min,Math.min(0,max)),ty=top-bottom;
  if(Math.abs(tx)>32 || Math.abs(ty)>40)throw Error("Support too far away");
  for(const p of group.parts){
    if(p.kind==="flow")throw Error("Flow needs a fixed route");
    if(p.path){
      let k=0;
      p.path=p.path.replace(/(?:\d+(?:\.\d*)?|\.\d+)/g,n=>String(round(+n+(k++%2?ty:tx))));
    }
    if(p.box){
      p.box[0]=round(p.box[0]+tx);p.box[1]=round(p.box[1]+ty);
      if(["line","vector","travel"].includes(p.kind)){
        p.box[2]=round(p.box[2]+tx);p.box[3]=round(p.box[3]+ty);
      }
    }
  }
}

// One centerline is used for both painting and motion. Restrict paths to
// straight segments so every bend can be a knot in a saved Studio track.
export function routePoints(path:string,r:number){
  const pieces=path.trim().split("L");
  if(pieces.length<2 || pieces.length>13 || !pieces[0].startsWith("M") || r<2 || r>9)
    throw Error("Invalid route");
  pieces[0]=pieces[0].slice(1);
  const points:Point[]=[];
  for(const pair of pieces){
    const fields=pair.trim().split(/\s*,\s*|\s+/);
    if(fields.length!==2 || fields.some(n=>!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(n)))throw Error("Invalid bend");
    const [x,y]=fields.map(n=>round(+n)),prev=points.at(-1);
    if(x<r || x>480-r || y<r || y>174-r || prev && prev[0]===x && prev[1]===y)
      throw Error("Route leaves the stage or repeats a point");
    points.push([x,y]);
  }
  return points;
}

export function followRoute(view:Studio,id:string,points:Point[],fractions:number[]){
  const distances=[0];
  for(let j=1;j<points.length;j++)distances.push(distances[j-1]+
    Math.hypot(points[j][0]-points[j-1][0],points[j][1]-points[j-1][1]));
  const total=distances.at(-1)!;
  const at=(d:number):Point=>{
    const j=Math.max(1,distances.findIndex(x=>x>=d));
    const f=(d-distances[j-1])/(distances[j]-distances[j-1]);
    return [0,1].map(k=>points[j-1][k]+f*(points[j][k]-points[j-1][k])) as Point;
  };
  for(const [i,f] of fractions.entries()){
    const start=(fractions[i-1]??f)*total,end=f*total;
    const middle=distances.filter(d=>d>Math.min(start,end) && d<Math.max(start,end));
    if(end<start)middle.reverse();
    const knots=[start,...middle,end];
    const ticks=[0];
    for(let j=1;j<knots.length-1;j++){
      const ideal=Math.round(12*(knots[j]-start)/(end-start));
      ticks.push(Math.max(ticks[j-1]+1,Math.min(ideal,12-(knots.length-1-j))));
    }
    ticks.push(12);
    move(view,i,{id},t=>{
      const tick=Math.round(t*12);
      const j=Math.max(1,ticks.findIndex(v=>v>=tick));
      const u=(tick-ticks[j-1])/(ticks[j]-ticks[j-1]);
      const [x,y]=at(Math.max(0,Math.min(total,knots[j-1]+(knots[j]-knots[j-1])*u)));
      return [x-points[0][0],y-points[0][1],0,1,1];
    });
  }
}
