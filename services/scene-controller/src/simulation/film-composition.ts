import {checkStudio,type Mark,type Studio} from "@ls/catalog";
import type {ModelRun} from "@ls/simulation";
import {drawingIssue} from "../drawing-review.ts";
import {auditModel} from "./model.ts";
import {sharedScale} from "./motion-bindings.ts";
import {move,pen,round} from "./art.ts";
import {sweepBox,type direction} from "./film-design.ts";
import type {z} from "zod";

export type Hinge={members:string[];pivot:[number,number];angles:number[];sweep:Box;
  label?:{id:string;sweep:Box;offsets:number[][][]}};
type Direction=z.infer<typeof direction>&{labels?:{text:string;x:number;y:number}[];spatial?:boolean;material?:boolean;hideTrend?:boolean;hinges?:Hinge[];contact?:Dot};
type Box={left:number;right:number;top:number;bottom:number};
type Dot={x:number;y:number};
const mid=(b:Box)=>({x:(b.left+b.right)/2,y:(b.top+b.bottom)/2});
const overlaps=(a:Box,b:Box)=>a.left<b.right && b.left<a.right && a.top<b.bottom && b.top<a.bottom;
const span=(a:Box,b:Box)=>({left:Math.min(a.left,b.left),right:Math.max(a.right,b.right),
  top:Math.min(a.top,b.top),bottom:Math.max(a.bottom,b.bottom)});

// The path parser has already admitted only absolute M/L/C/Q/Z. Include
// the control hull and stroke. A chord between two safe boxes is safe too.
export function extent(m:Mark):Box{
  if(m[0]==="rect")return {left:m[2],right:m[2]+m[4],top:m[3],bottom:m[3]+m[5]};
  if(m[0]==="circle")return {left:m[2]-m[4],right:m[2]+m[4],top:m[3]-m[4],bottom:m[3]+m[4]};
  if(m[0]==="text"){
    const half=m[4].length*m[6]*.45;
    return {left:m[2]-half,right:m[2]+half,top:m[3]-8,bottom:m[3]+8};
  }
  const pairs=m[0]==="path"?m[2].match(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g)!.map(Number):[m[2],m[3],m[4],m[5]];
  const xs=pairs.filter((_,i)=>!(i%2)),ys=pairs.filter((_,i)=>i%2);
  const r=(m[0]==="line"?m[7]:m[4])/2;
  return {left:Math.min(...xs)-r,right:Math.max(...xs)+r,top:Math.min(...ys)-r,bottom:Math.max(...ys)+r};
}

// Try the director's anchors, then use an unobstructed baseline. Empty
// rectangles are induced by readout edges, not a list of panel layouts.
function space(anchors:Dot[],widths:number[],world:Box){
  const boxes=anchors.map(({x,y},i)=>({left:x-widths[i]/2,right:x+widths[i]/2,top:y-26,bottom:y+26}));
  if(boxes.some((b,i)=>b.left<0 || b.right>480 || b.top<0 || b.bottom>240 ||
    boxes.slice(0,i).some(a=>overlaps(a,b))))return;
  let best:Box|undefined,score=0;
  for(const left of [0,...boxes.map(b=>b.right)])for(const right of [480,...boxes.map(b=>b.left)])
    for(const top of [0,...boxes.map(b=>b.bottom)])for(const bottom of [240,...boxes.map(b=>b.top)]){
      const w=right-left,h=bottom-top;
      if(w<228 || h<98)continue;
      const area={left,right,top,bottom};
      const size=Math.min(w/(world.right-world.left),h/(world.bottom-world.top));
      if(size>score && !boxes.some(b=>overlaps(b,area))){score=size;best=area;}
    }
  if(best && score>=.68)return best;
}

// Score the whole swept field, including its negative space. A narrow
// subject can sit between two readings. A wide one needs a clear horizon.
function composeField(world:Box,widths:number[],layers:Mark[][],shots?:string[]){
  const count=widths.length,origin=mid(world);
  const w=world.right-world.left,h=world.bottom-world.top;
  const feature=layers.flatMap((frame,i)=>frame.filter(m=>shots?.[i] && shots[i]!=="wide" &&
    m[1].startsWith("art-"+shots[i]+"_")));
  const aim=feature.length?mid(feature.map(extent).reduce(span)):origin;
  const side=(left:boolean)=>widths.map((width,i)=>({
    x:left?width/2+6:474-width/2,y:120+(i-(count-1)/2)*78
  }));
  const band=(top:boolean)=>widths.map((_,i)=>({x:480*(i+.5)/count,y:top?29:211}));
  const layouts=[side(false),side(true),band(false),band(true)];
  if(count===2)layouts.push([side(true)[0],side(false)[1]].map(p=>({...p,y:120})));
  let best:{area:Box;anchors:Dot[];score:number}|undefined;
  for(const [i,anchors] of layouts.entries()){
    const area=space(anchors,widths,world);
    if(!area)continue;
    const a=area.right-area.left,b=area.bottom-area.top;
    const scale=Math.min(2,(a-16)/w,(b-16)/h);
    const fill=w*h*scale*scale/(a*b);
    const lead=((aim.x-origin.x)*(240-mid(area).x)/w+(aim.y-origin.y)*(120-mid(area).y)/h)/480;
    const score=scale*(1+fill*.12+lead+(i===4 ? .045 : 0));
    if(!best || score>best.score)best={area,anchors,score};
  }
  return best;
}

function history(view:Studio,run:ModelRun,anchors:Dot[],widths:number[],paired:boolean,assembly:boolean,material=false){
  const colors=view.finish==="section"?["#ffe29b","#97d7ff","#ebbaa7"]:
    view.finish==="luminous"?["#9eecff","#e6b5fe","#ffca8c"]:["#5de2cf","#ffb866","#bbabff"];
  for(const [i,frame] of view.frames.entries()){
    const draw=pen(frame);
    for(const [j,s] of run.signals.entries()){
      const {x,y}=anchors[j],w=widths[j]-22;
      const label=frame.find(m=>m[1]==="v-"+s.key);
      if(!label || label[0]!=="text")throw Error("Missing signal label");
      const color=colors[j];
      label[2]=x;label[3]=paired?y-13:y;label[5]=color;
      label[6]=Math.min(label[6],Math.floor((w-2)/(.66*label[4].length)),13);
      if(!paired)continue;
      const px=(k:number)=>x-w/2+w*k/(s.values.length-1);
      const max=assembly?sharedScale(run,s):s.max;
      const py=(k:number)=>y+18-17*(s.values[k]-s.min)/(max-s.min);
      draw.line((material?"trend-axis-":"axis")+j,px(0),y+18,px(s.values.length-1),y+18,"#687886",.7);
      const end=i*run.stride;
      if(end){
        const count=Math.min(end,24);
        const d=Array.from({length:count+1},(_,q)=>{
          const k=Math.round(q*end/count);
          return (q?"L":"M")+round(px(k))+" "+round(py(k));
        }).join("");
        draw.path("trace"+j,d,color,1.6);
      }
      draw.dot("sample"+j,px(end),py(end),2.4,color);
    }
  }
}

// Compose immutable, individually addressable marks in a single world.
// The camera transforms only the world. Signal evidence stays stationary.
// 13 samples use the existing cinematic player and its pause/seek clock.
export function composeFilm(source:Studio,run:ModelRun|undefined,plan:Direction,paired:boolean){
  // The pipe and the swept disc bound child motion within the camera.
  if(source.tracks?.some(t=>!("id" in t) || !/-(flow|spin)$/.test(t.id)) || (run?.signals.length??0)>3)return;
  const view=structuredClone(source);
  for(const frame of view.frames)for(const [i,label] of (plan.labels??[]).entries())
    pen(frame).text(plan.labels?.length===1?"art-subject_name":"art-body"+i+"_name",label.x,label.y,label.text,"#e0f3ff",10);
  const layers=view.frames.map(f=>f.filter(m=>m[1].startsWith("art-")));
  const members=layers[0].map(m=>m[1]);
  if(members.length<2 || layers.some(f=>f.length!==members.length || f.some((m,k)=>m[1]!==members[k])))return;
  const spinning=new Set(source.tracks?.flatMap(t=>"id" in t && t.id.endsWith("-spin")?[t.id]:[]));
  const bounds=(m:Mark)=>spinning.has(m[1])?sweepBox(m):extent(m);
  const hinges=plan.hinges??[];
  const attached=new Set(hinges.flatMap(h=>h.members));
  const stationary=members.filter(id=>!attached.has(id));
  const sweeps=hinges.map(h=>h.label?span(h.sweep,h.label.sweep):h.sweep);
  // A particle can leave the painted assembly. Fit the camera to its
  // full translation even when there is no pipe underneath its path.
  for(const track of source.tracks??[]){
    if(!("id" in track) || !track.id.endsWith("-flow"))continue;
    const mark=layers[track.frame]?.find(m=>m[1]===track.id);
    if(!mark || mark[0]!=="circle")continue;
    const {left,right,top,bottom}=extent(mark);
    for(const [x,y] of track.points)
      sweeps.push({left:left+x,right:right+x,top:top+y,bottom:bottom+y});
  }
  const world=[...layers.flat().map(bounds),...sweeps].reduce(span);
  const signals=run?.signals??[];
  const count=signals.length;
  const widths=signals.map(s=>{
    const length=Math.max(...view.frames.map(f=>String(f.find(m=>m[1]==="v-"+s.key)?.[4]).length));
    return Math.min(480/count-4,Math.max(118,Math.ceil(length*8.6)+26));
  });
  const preferred=signals.map(s=>plan.readouts?.find(r=>r.signal===s.key));
  let anchors:Dot[]=preferred.every(Boolean)?preferred as Dot[]:[];
  let area=anchors.length?space(anchors,widths,world):!count?{left:0,top:0,right:480,bottom:240}:undefined;
  if(count && !area && !hinges.length){
    const fit=composeField(world,widths,layers,plan.shots);
    if(fit){area=fit.area;anchors=fit.anchors;}
  }
  if(plan.spatial && count && !area){
    const side=signals.map((_,j)=>({x:478-widths[j]/2,y:240*(j+.5)/count}));
    const right=space(side,widths,world);
    if(right && (right.right-right.left)/(world.right-world.left)>180/(world.bottom-world.top)){
      area=right;
      anchors=side;
    }
  }
  if(!area){
    anchors=signals.map((_,j)=>({x:480*(j+.5)/count,y:211}));
    area=space(anchors,widths,world);
  }
  if(!area)return;
  if(run)history(view,run,anchors,widths,!plan.hideTrend && (paired || !!plan.material),
    !!plan.material || !!plan.spatial || (plan.labels?.length??0)>1,plan.material);
  const w=world.right-world.left,h=world.bottom-world.top;
  const width=area.right-area.left,height=area.bottom-area.top;
  const scale=Math.min(2,(width-16)/w,(height-16)/h);
  const origin=mid(world),center=mid(area);
  const pivot:[number,number]=[round(origin.x),round(origin.y)];
  const pose=(i:number)=>{
    // Establish context before tracking a change, then return to the whole
    // mechanism. Preserve useful authored shots and explicit wide shots.
    const middle=i>0 && i<layers.length-1;
    const target=plan.labels?.length===1?"subject":plan.labels?"body"+Math.min(plan.labels.length-1,
      Math.round((i-1)*(plan.labels.length-1)/Math.max(1,layers.length-3))):undefined;
    const id=plan.shots?.[i]??(middle?target:"wide");
    let chosen=id && id!=="wide"?layers[i].filter(m=>m[1].startsWith("art-"+id+"_")):[];
    // When an alternate has different layer names, follow the observed
    // movement instead of retaining an invalid target from the primary.
    if(!chosen.length && id!=="wide" && i>0 && (id || i<layers.length-1)){
      chosen=layers[i].filter((m,j)=>JSON.stringify(m)!==JSON.stringify(layers[i-1][j]) || /-(pipe|spin)$/.test(m[1]));
    }
    // Track a feature already in motion. Only use the changing parts'
    // envelope when the director did not specify a particular target.
    const contact=id==="contact"?plan.contact:undefined;
    const focus=contact??(chosen.length?mid(chosen.map(bounds).reduce(span)):origin);
    const coverage=chosen.length?chosen.map(bounds).reduce(span):world;
    const detail=Math.max((coverage.right-coverage.left)/w,(coverage.bottom-coverage.top)/h);
    // Ease from an establishing shot into the exposed material and settle
    // at a closer final view. Never enlarge beyond the swept safe area.
    // A section starts close to the interface. A light field opens out
    // from the source. Keep a fixed camera for a flat comparison.
    const push=view.finish==="flat" ? .95 :
      view.finish==="luminous" && !chosen.length ? (i ? .78 : .94) :
      view.finish==="section" ? (chosen.length ? .995 : .87) :
      chosen.length?Math.min(.995,.93+.09*(1-detail)):i ? .89 : .77;
    let framing=chosen.length ? .995 : plan.spatial ? (hinges.length ? .86 : .77) : .84;
    if(plan.material)framing=push;
    else if(contact)framing=.995;
    else if(plan.spatial && hinges.length && view.finish){
      if(view.finish==="flat")framing=.91;
      else if(!chosen.length)framing=view.finish==="section" ? .78 : .84;
    }
    const zoom=Math.floor(scale*framing*100)/100;
    const offset=(delta:number,room:number)=>{
      // Keep the complete mechanism in view when a detail is on the
      // far edge of a narrow cutaway. Leave lead room on both sides.
      if(view.finish==="flat")return 0;
      const limit=plan.spatial && hinges.length?Math.min(room,36):room;
      return Math.max(-limit,Math.min(limit,delta*zoom));
    };
    return [center.x-origin.x+offset(origin.x-focus.x,(width-w*zoom)/2-5),
      center.y-origin.y+offset(origin.y-focus.y,(height-h*zoom)/2-5),zoom];
  };
  for(let i=0;i<layers.length;i++){
    const from=pose(Math.max(0,i-1)),to=pose(i);
    const camera=(t:number)=>{
      const u=Math.min(1,t*1.5),a=u*u*u*(10+u*(6*u-15));
      const [x,y,k]=to.map((v,j)=>from[j]+(v-from[j])*a);
      return [x,y,k];
    };
    if(stationary.length)move(view,i,{members:stationary,pivot},t=>{
      const [x,y,k]=camera(t);
      return [x,y,0,k,1];
    });
    // Fuse each rigid assembly with the shared camera. Its local pivot
    // must map to the exact same screen point as the stationary bearing.
    for(const hinge of hinges){
      const start=hinge.angles[Math.max(0,i-1)],end=hinge.angles[i];
      // Translate the caption under the camera, outside the rotating
      // assembly. It follows the same angle samples and remains upright.
      const label=hinge.label;
      if(label)move(view,i,{id:label.id},t=>label.offsets[i][Math.round(t*12)]);
      move(view,i,{members:hinge.members,pivot:hinge.pivot},t=>{
        const [x,y,k]=camera(t);
        const turn=start+(end-start)*t;
        const delta=round(k)-1;
        return [round(x)+delta*(hinge.pivot[0]-pivot[0]),round(y)+delta*(hinge.pivot[1]-pivot[1]),turn,k,1];
      });
    }
  }
  if(run)auditModel(view,run);
  if("error" in checkStudio(view) || drawingIssue(view))return;
  return view;
}
