import {stationaryGap} from "./contour-contact.ts";
import {walkPaint} from "./spatial-constraints.ts";
import type {Solid} from "./scene-relations.ts";
import {round} from "./art.ts";

type Command={verb:string;values:number[]};
export type Contour=ReturnType<typeof contour>;
export class ContactError extends Error {}
const fail=(message:string):never=>{throw new ContactError(message);};

// Work on the same rounded, absolute contour the player receives. Curves
// retain their control points, and no bounding-box edge counts as contact.
export function contour(commands:Command[]){
  const xs:number[]=[],ys:number[]=[];
  const d=commands.map(({verb,values})=>verb+values.map((v,j)=>{
    (j%2?ys:xs).push(v);
    return v;
  }).join(" ")).join("");
  const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
  const closed=commands.at(-1)?.verb==="Z" && commands.every((c,i)=>!i || c.verb!=="M" || commands[i-1].verb==="Z");
  return {commands,d,l,r,t,b,x:(l+r)/2,y:(t+b)/2,w:r-l,h:b-t,closed};
}

function solid(c:Contour):Solid{
  return {id:"surface",parts:[{start:c.commands}],box:[0,0,100,100],boxes:[[0,0,100,100]]};
}

export function clearance(first:Contour,last:Contour,axis:"x"|"y"){
  let gap:number;
  try{gap=stationaryGap(solid(first),solid(last),axis==="y"?"top":"left");}
  catch{return fail("Simplify the filled contact contours and keep each support in one piece.");}
  if(!Number.isFinite(gap))return fail("Align the three parts so their facing surfaces overlap.");
  return gap;
}

export function transformContour(c:Contour,axis:"x"|"y",offset:number,scale=1){
  const center=c[axis];
  return contour(c.commands.map(({verb,values})=>({verb,values:values.map((v,j)=>
    j%2===(axis==="x"?0:1)?round(center+(v-center)*scale+offset):v)})));
}

// A moving-coil former spans the distance from the winding to the diaphragm.
// Measure both ends of its strip on the painted profiles, including curves.
// Keep the strip in the winding's own path so it cannot drift during replay.
export function fitFormer(coil:Contour,cone:Contour){
  const axis=Math.abs(coil.x-cone.x)>Math.abs(coil.y-cone.y)?"x":"y";
  const vertical=axis==="y",sign=coil[axis]<cone[axis]?1:-1;
  const start=vertical?Math.max(coil.l,cone.l):Math.max(coil.t,cone.t);
  const end=vertical?Math.min(coil.r,cone.r):Math.min(coil.b,cone.b);
  if(end-start<2 || !coil.closed || !cone.closed)return;
  const face=(c:Contour,t:number,dir:number)=>{
    let edge=-Infinity;
    walkPaint(solid(c),(x,y,u,v)=>{
      const [l,r,a,b]=vertical?[x,u,y,v]:[y,v,x,u];
      if(l!==r && t>=Math.min(l,r) && t<=Math.max(l,r))
        edge=Math.max(edge,dir*(a+(b-a)*(t-l)/(r-l)));
    });
    return round(edge*dir);
  };
  const point=(t:number,n:number)=>vertical?[t,n]:[n,t];
  const left=round(start+.25*(end-start)),right=round(end-.25*(end-start));
  const samples=[left,(left+right)/2,right].map(t=>({t,a:face(coil,t,sign),b:face(cone,t,-sign)}));
  if(samples.some(({a,b})=>!Number.isFinite(a+b) || sign*(b-a)>120))return;
  if(samples.some(({a,b})=>sign*(b-a)<=.3))return {axis,coil} as const;
  const bridge=[...samples.map(({t,a})=>point(t,a)),...samples.reverse().map(({t,b})=>point(t,b))];
  return {axis,coil:contour([...coil.commands,...bridge.map((values,i)=>({verb:i?"L":"M",values})),{verb:"Z",values:[]}])} as const;
}

// The assembly moves along one normal. Its tangential coordinates never
// change, so every projected edge-pair separation is affine in the tween.
// The minimum is concave. Endpoints bound penetration and twice the midpoint
// residual bounds any interior separation (allowing for coordinate rounding).
export function fitCompression(a:Contour,core:Contour,b:Contour,axis:"x"|"y"){
  if([a,core,b].some(c=>!c.closed || Math.min(c.w,c.h)<3 || c.commands.filter(v=>v.verb==="M").length!==1))
    fail("Use one substantial closed contour each for both supports and the flexible layer.");
  for(const c of [a,core,b]){
    let twiceArea=0;
    walkPaint(solid(c),(x,y,u,v)=>{twiceArea+=x*v-y*u;});
    if(Math.abs(twiceArea)<.1*c.w*c.h)fail("Use a filled contact body with visible material area.");
  }
  const reversed=a[axis]>b[axis];
  const [lo,hi]=reversed?[b,a]:[a,b];
  if(lo[axis]>=core[axis] || hi[axis]<=core[axis])fail("Place the flexible part between the two support centers.");
  const gapA=clearance(lo,core,axis),gapB=clearance(core,hi,axis);
  // Split the placement error. A misplaced core is recentered before the
  // two supports travel equally. Never scale the rigid bodies to hide gaps.
  const shift=round((gapB-gapA)/2);
  const seated=transformContour(core,axis,shift);
  const at=(compression:number)=>{
    const layer=transformContour(seated,axis,0,1-compression);
    const left=round(clearance(lo,layer,axis)),right=-round(clearance(layer,hi,axis));
    const first=transformContour(lo,axis,left),last=transformContour(hi,axis,right);
    if([first,layer,last].some(c=>c.l<0 || c.r>480 || c.t<26 || c.b>238) ||
      clearance(first,last,axis)<-.01)fail("Leave space around both supports. They must not intersect.");
    if(Math.max(Math.abs(clearance(first,layer,axis)),Math.abs(clearance(layer,last,axis)))>.012)
      fail("Use simpler, opposing support faces.");
    return {layer,first,last,left,right};
  };
  const rest=at(0);
  for(const amount of [.26,.19,.13]){
    const end=at(amount),mid=at(amount/2);
    if(end.left-rest.left<.3 || rest.right-end.right<.3)continue;
    if(Math.max(Math.abs(mid.left-(rest.left+end.left)/2),
      Math.abs(mid.right-(rest.right+end.right)/2))>.04)continue;
    return (loaded:boolean)=>{
      const {layer,first,last,left,right}=loaded?end:rest;
      return reversed?{a:last,core:layer,b:first,da:right,db:left}:{a:first,core:layer,b:last,da:left,db:right};
    };
  }
  return fail("Use opposing faces with a stable contact point while the layer compresses.");
}

export const compressionQuestion=(q:string)=>
  !/\b(?:profile view|side view|end view|exploded view|radial|rotating|shaft|piston|valve|door|spring|inflatable)\b/i.test(q) &&
  (/\b(?:gaskets?|flat seals?)\b/i.test(q) && /\b(?:deform\w*|compress\w*|pressur\w*|flanges?|clamp\w*|squeez\w*)\b/i.test(q) ||
   /\b(?:rubber|foam|elastic|silicone|pad|cushion|washer|elastomer)\b/i.test(q) &&
   /\b(?:between|opposing|sandwich\w*)\b/i.test(q) && /\b(?:compress\w*|squeez\w*|deform\w*|clamp\w*)\b/i.test(q));

export const compressionBrief=[
  "Call direct_mechanism. Illustrate a cutaway of one real clamped joint. Author original materials and contours. No arrows.",
  "Draw three filled solids named upper, pad, lower with clear labels and contrasting hex colors. The host automatically seats both supports on the pad contours and animates compression.",
  "Use absolute M L Q C Z paths in the same 0..100 world, x across and y down. Top plate y 12..38, soft pad y 38..62, bottom plate y 62..88. Give each ONE closed path ending Z. Broad flat mating edges, rounded pad ends and distinctive outer profiles. Keep edges inside 5..95. Use detail paths in the same space for fastener heads, machined grooves, highlights and hatching on each rigid part.",
  "Write an introduction identifying the assembly at rest and a takeaway explaining its purpose under load. The controller narrates the two intervening shots from actual contact and compression. No numbers, moving fluid, side bulge or guarantee against leaks. Distinguish clamping from fluid pressure."
].join(" ");
