import {round} from "./art.ts";

export type Coupling="belt"|"rolling";
type Box=[number,number,number,number];
type Point=[number,number];

// Select only explicit, two-shaft no-slip examples. Leave gear teeth,
// idlers, crossed belts, slip and multi-stage trains to free authoring.
export function driveKind(text:string):Coupling|undefined{
  if(/\b(?:gear\w*|chain|idler|crossed|slipping|slips|three|multiple|stages?|trains?|slack|toothed)\b/i.test(text))return;
  if(/\bbelt\b/i.test(text) && /\bpulleys?\b/i.test(text))return "belt";
  if(/\b(?:friction wheels?|friction drive|rubber wheels?|friction rollers?)\b/i.test(text) &&
    /\b(?:drive[s]?|touch\w*|against|contact|turns?|rotate\w*)\b/i.test(text))return "rolling";
}

// A shared time parameter makes tangential displacement equal at every
// sample, even with different radii or a reversing driver.
export function transmission(kind:Coupling,r:number,s:number,tilt:number,gap:number,angles:number[]){
  const ratio=(kind==="belt"?1:-1)*r/s;
  const output=angles.map(a=>a*ratio);
  if(new Set(angles).size<2 || output.some(a=>Math.abs(a)>720))throw Error("Invalid drive motion");
  const theta=tilt*Math.PI/180;
  const span=r+s+(kind==="belt"?gap:0);
  const dx=span*Math.cos(theta)/2,dy=span*Math.sin(theta)/2;
  return {
    driver:[240-dx-r,120-dy-r,2*r,2*r] as Box,
    driven:[240+dx-s,120+dy-s,2*s,2*s] as Box,
    output
  };
}

// A taut open belt bounds the convex hull of both disks. A separating
// projection clears both spans and both wraps, including stroke and rounding.
// Sampling axes conservatively skips marginal placements.
export function outsideBelt([x,y,w,h]:Box,driver:Box,driven:Box){
  for(let i=0;i<16;i++){
    const u=Math.cos(i*Math.PI/8),v=Math.sin(i*Math.PI/8);
    const near=(x+(u<0?w:0))*u+(y+(v<0?h:0))*v;
    if([driver,driven].every(([a,b,d])=>near>(a+d/2)*u+(b+d/2)*v+d/2+2))return true;
  }
  return false;
}

// External common tangents, followed by the outer arc of each wheel.
// Use cubic pieces of at most 90 degrees, supported by the Studio player.
export function beltPath(driver:Box,driven:Box){
  const wheel=([x,y,w]:Box)=>({x:x+w/2,y:y+w/2,r:w/2});
  const a=wheel(driver),b=wheel(driven);
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
  if(d<=a.r+b.r)throw Error("Overlapping drive");
  const theta=Math.atan2(dy,dx),alpha=Math.acos((a.r-b.r)/d);
  const start=theta-alpha,end=theta+alpha;
  const point=(w:typeof a,t:number,k=0):Point=>[
    round(w.x+w.r*(Math.cos(t)-k*Math.sin(t))),
    round(w.y+w.r*(Math.sin(t)+k*Math.cos(t)))
  ];
  function arc(w:typeof a,from:number,to:number){
    const n=Math.ceil((to-from)/(Math.PI/2)),delta=(to-from)/n;
    const k=4*Math.tan(delta/4)/3;
    return Array.from({length:n},(_,i)=>{
      const t=from+i*delta;
      return "C"+[...point(w,t,k),...point(w,t+delta,-k),...point(w,t+delta)].join(" ");
    }).join(" ");
  }
  return "M"+point(a,start).join(" ")+" L"+point(b,start).join(" ")+" "+arc(b,start,end)+
    " L"+point(a,end).join(" ")+" "+arc(a,end,start+2*Math.PI)+" Z";
}
