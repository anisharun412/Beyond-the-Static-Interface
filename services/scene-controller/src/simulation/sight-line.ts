import type {Studio} from "@ls/catalog";
import {move,pen,round} from "./art.ts";
import {face} from "./relationships.ts";
import {legibleInk} from "./visual-critic.ts";

export const interruptedPath=(text:string)=>
  /\b(?:beam|optical interrupter|photointerrupter|light path)\b/i.test(text) &&
  /\b(?:block\w*|interrup\w*|occlud\w*|breaks?|cuts?)\b/i.test(text) &&
  /\b(?:tab|flag|shutter|blade|carriage|slide[r]?)\b/i.test(text) &&
  !/\b(?:rotat\w*|hinged?|reflec\w*|mirror|refrac\w*|splitter|swing\w*)\b/i.test(text);

export const sightGuide="Give title, steps and rig. Four steps: clear path, obstruction enters, blocked hold, retract until clear. Explain the sensor change without assuming output polarity. In rig.sight give four distinct actor ids: from (source), to (receiver), blocker (opaque tab), carrier (moving support). Draw those four actors in rig.actors with id, label, box [left,top,width,height] in a 480x240 world and parts. Choose either beam axis by separating the two fixed bodies widely. Place the carrier on the approach side. Make the carrier narrower than the gap. Place the tab midway between sensors. Its first part MUST be a filled rect [0,0,100,100]. Give each piece distinctive layered artwork. Each part needs hex color and one local 0..100 shape: rect [x,y,w,h], circle [cx,cy,r] or path M L Q C Z. Keep all edges within bounds. Use 2 to 4 layers per piece. The compiler aligns the lenses, attaches the tab, moves the pair in and back perpendicular to the beam, and draws the beam. No other actors or movement fields.";

type Body=Parameters<typeof face>[0];
type Box=Body["box"];
export type Sight={from:string;to:string;blocker:string;carrier:string};
const side=(axis:number,sign:number)=>axis===0?(sign===1?"right":"left"):(sign===1?"bottom":"top");
const center=(b:Box,i:number)=>b[i]+b[i+2]/2;
function port(body:Body,i:number,sign:number){
  const p=face(body,side(i,sign)),b=body.boxes[0];
  return p.map((n,k)=>b[k]+b[k+2]*n/100);
}

// Solve in the coordinates of the directed ray. The tab moves normal to
// the ray. Its full-width leading face crosses halfway through each stroke.
export function solveSight(bodies:Map<string,Body>,link:Sight,steps:string[]){
  const roles=[link.from,link.to,link.blocker,link.carrier];
  if(steps.length!==4 || new Set(roles).size!==4 || roles.some(id=>!bodies.has(id)))
    throw Error("Invalid sight line");
  const [a,b,tab,base]=roles.map(id=>bodies.get(id)!);
  const delta=(i:number)=>center(b.box,i)-center(a.box,i);
  const i=Math.abs(delta(0))>=Math.abs(delta(1))?0:1,j=1-i;
  const sign=Math.sign(delta(i));
  const start=port(a,i,sign),end=port(b,i,-sign);
  const gap=sign*(end[i]-start[i]),width=tab.box[i+2],depth=tab.box[j+2];
  if(gap<width+24 || width<5 || depth<12)throw Error("Invalid sight line");
  const approach=center(base.box,j)>=start[j]?1:-1;
  const distance=Math.min(depth*.42,28);
  const anchor=port(base,j,-approach);
  // Keep a broad or asymmetric support clear of both endpoints when
  // possible. Preserve the authored offset anywhere in the free interval.
  const left=anchor[i]-base.box[i],right=base.box[i+2]-left;
  const lo=Math.min(start[i],end[i]),hi=Math.max(start[i],end[i]);
  const min=lo+Math.max(width/2+12,left+3),max=hi-Math.max(width/2+12,right+3);
  const mid=min<=max?Math.max(min,Math.min(max,center(tab.box,i))):(lo+hi)/2;
  for(const [k,blocked] of [false,true,true,false].entries()){
    const edge=start[j]+approach*distance*(blocked?-1:1);
    b.boxes[k][j]+=start[j]-end[j];
    tab.boxes[k][i]=mid-width/2;
    tab.boxes[k][j]=edge-(approach<0?depth:0);
    base.boxes[k][i]+=mid-anchor[i];
    base.boxes[k][j]+=edge+approach*depth-anchor[j];
    // A broad carriage can hit either fixed body even if the tab fits.
    const r=base.boxes[k];
    if([a,b].some(host=>{
      const h=host.boxes[k];
      return [i,j].every(d=>r[d]<h[d]+h[d+2] && h[d]<r[d]+r[d+2]);
    }))throw Error("Invalid sight line");
  }
  const claims=[/\b(?:beam (?:is |stays )?(?:blocked|cut|interrupted)|no light|blocked path|blocks the beam)\b/i,
    /\b(?:beam (?:passes|reaches)|unblocked|unobstructed|light (?:is )?restored|clears the beam)\b/i];
  const fallback=["Light reaches the receiver across the clear gap.","The carrier moves the opaque tab into the light path.",
    "The tab holds the beam off the receiver.","The tab retracts and light reaches the receiver again."];
  steps.forEach((s,k)=>{
    if(claims[Number(k===1 || k===2)].test(s) || /\b(?:HIGH|LOW|left|right|upward|downward)\b/i.test(s) ||
       k===2 && /\b(?:enters|retracts|withdraws|returns|moves|slides|travels|shifts|clears|unblocks)\b/i.test(s))
      steps[k]=fallback[k];
    else if(k===2){
      // A sustained obstruction isn't a second crossing. Keep the authored
      // explanation of what the receiver senses during this stationary cue.
      steps[k]=s.replace(/\b(?:blocks|cuts|interrupts) (?:the )?(beam|light path)\b/gi,"keeps the $1 blocked");
      if(steps[k].length>240)steps[k]=fallback[k];
    }
  });
  return {i,sign,a,b,tab};
}

export function drawSight(view:Studio,solution:ReturnType<typeof solveSight>,reserved:Box[]){
  const {i,sign,a,b,tab}=solution;
  const start=port(a,i,sign),end=port(b,i,-sign),edge=[...start];
  edge[i]=tab.boxes[0][i]+(sign<0?tab.boxes[0][i+2]:0);
  const j=1-i;
  for(const [k,r] of tab.boxes.entries()){
    const penetration=Math.min(start[j]-r[j],r[j]+r[j+2]-start[j]);
    if((k===1 || k===2?penetration:-penetration)<2)throw Error("Invalid sight line");
  }
  reserved.push([Math.min(start[0],end[0])-4,Math.min(start[1],end[1])-4,
    Math.abs(end[0]-start[0])+8,Math.abs(end[1]-start[1])+8]);
  const ink=legibleInk("#ff9f30",view.background);
  // Short rays around the receiving aperture show the optical state even
  // in a monochrome palette. Stay on the gap side of the lens.
  const rays=[-1,1].map(d=>{
    const point=(r:number)=>end.map((n,k)=>round(n+r*(k===i?-sign:d*1.35))).join(" ");
    return "M"+point(2)+" L"+point(6);
  }).join(" ");
  for(const [k,frame] of view.frames.entries()){
    const draw=pen(frame);
    draw.line("art-incident",start[0],start[1],edge[0],edge[1],ink,2);
    draw.line("art-transmitted-flow",edge[0],edge[1],end[0],end[1],ink,2);
    // One sample of fade on the clear side. The beam must never shine
    // through the tab. Both the stroke and the track use cue progress.
    draw.path("art-aperture-flow",rays,ink,1.8);
    for(const id of ["art-transmitted-flow","art-aperture-flow"])
      move(view,k,{id},t=>[0,0,0,1,k===0 || k===1 && t<.5 || k===3 && t>.5?1:0]);
  }
}
