import {z} from "zod";
import {luminance,type Studio} from "@ls/catalog";
import type {ModelRun} from "@ls/simulation";
import {drawing,pen,round} from "./art.ts";
import {composeFilm} from "./film-composition.ts";
import {legibleInk} from "./visual-critic.ts";

const id=z.string().regex(/^[a-zA-Z][a-zA-Z0-9]{0,12}$/);
const color=z.string().regex(/^#(?:[\da-fA-F]{3}|[\da-fA-F]{6})$/);
const coord=z.number().min(-480).max(960);
const size=z.number().min(2).max(600);
const box=z.tuple([coord,coord,size,size]);
const unit=z.number().min(0).max(100);
const point=z.tuple([unit,unit]);
const path=z.string().trim().min(1).max(240).regex(/^[MLCQZ0-9.,\s]+$/);
const part=z.strictObject({
  path,color,stroke:z.number().min(0).max(10).optional(),
  morph:path.optional().describe("End contour with the same command sequence and number of points.")
});
const joint=z.strictObject({from:id,to:id,a:point,b:point,color});
const actor=z.strictObject({
  id,label:z.string().trim().min(1).max(18).regex(/^[^\r\n{}]+$/).optional(),
  box:box.describe("World rectangle [left,top,width,height] at progress zero."),
  to:box.optional().describe("World rectangle at progress one."),
  parts:z.array(part).min(1).max(8)
});
const rig=z.strictObject({
  actors:z.array(actor.extend({
    signal:z.string().regex(/^[a-zA-Z]\w{0,19}$/).optional(),
    poses:z.array(z.number().min(0).max(1)).min(2).max(8).optional()
  })).min(2).max(7),
  joints:z.array(joint).max(7).optional(),
  shots:z.array(id).max(8).optional(),paper:color.optional()
});
export const measuredRig=rig.extend({
  actors:z.array(rig.shape.actors.element.omit({poses:true})).min(2).max(7)
});
const story=z.strictObject({
  title:z.string().trim().min(1).max(70),
  steps:z.array(z.string().trim().min(1).max(200)).min(3).max(6),
  rig:rig.extend({actors:z.array(rig.shape.actors.element.omit({signal:true})).min(2).max(7)})
});
const guide="Draw ONE physical or conceptual space. Use rig.actors in paint order. Use 3-5 named actors and 8-14 parts total. Place them freely in a 480x240 world with box=[left,top,width,height]. Compose in depth, use vertical space, cutaways, nested parts and negative space. Avoid a row of icons or cards. Each part is an ORIGINAL local path inside its own actor: absolute M L C Q Z, coordinates 0..100, hex color, stroke 0 for fill or 1-4 for a line. Layer materials, silhouettes, shadows, small details. Use distinct short ASCII ids. Give key actors short labels. Animate at least one actor with to=[left,top,width,height] or a part morph (matching commands). Keep stationary references fixed. Optional joints are rods or cables connecting from and to actor ids at local points a and b in 0..100. Use shots, one id per cue, wide then successive moving details then wide. No code.";
export const rigGuide=guide+" For each moving actor set signal to one exact changing key. Its sampled MINIMUM maps to box and original paths, MAXIMUM to to and morph. When a quantity decreases it starts at to. Never invent readings. Use film.rig, without chain or drawing.";
export function spatialParameters(){
  const {$schema:_,...parameters}=z.toJSONSchema(z.strictObject({rig:measuredRig}),{target:"draft-7"});
  return parameters;
}
export function spatialTool(){
  const {$schema:_,...parameters}=z.toJSONSchema(story,{target:"draft-7"});
  return {type:"function",function:{name:"direct_mechanism",parameters,
    description:"Explain a working mechanism through a single illustrated, narrated sequence."}};
}
export const spatialGuide=guide+" Give 3-5 steps that explain cause and effect in the user's language. For each moving actor supply poses, one progress fraction from 0 to 1 per step. Sequence the action and reaction. Only qualitative explanation, no numeric estimates.";
export function spatialQuestion(text:string){
  return /\b(?:how|explain|show|illustrate|animate|demonstrate)\b/i.test(text) &&
    /\b(?:mechanism|mechanical|pulley|piston|linkage|lever|hinge|actuator|elevator|lift|hydraulic|brake|valve|clutch|relay|switch|solenoid|pump|engine|compressor|gearbox|gripper|crane|conveyor|press|suspension|cutaway|cross.section)\b/i.test(text);
}

// Only numeric shape coordinates reach the renderer. Preserve compatible
// paths across frames so interpolation cannot swap one part for another.
function parsePath(d:string){
  const tokens=d.match(/[MLCQZ]|\d+(?:\.\d+)?|\.\d+/g)??[];
  if(tokens[0]!=="M" || tokens.length>100 || /\d*\.\d*\.|\.(?!\d)/.test(d))throw Error("Invalid local contour");
  const commands:{verb:string;values:number[]}[]=[];
  let i=0,last="";
  while(i<tokens.length){
    let verb=tokens[i];
    if(/^[MLCQZ]$/.test(verb))i++;
    else if(last && last!=="Z")verb=last==="M"?"L":last;
    else throw Error("Missing path command");
    const count=verb==="Z"?0:verb==="Q"?4:verb==="C"?6:2;
    const values=tokens.slice(i,i+count).map(Number);
    if(values.length!==count || values.some(v=>!Number.isFinite(v) || v<0 || v>100))throw Error("Use 0..100 local coordinates");
    commands.push({verb,values});
    last=verb;
    i+=count;
  }
  if(!commands.some(c=>!["Z","M"].includes(c.verb)))throw Error("Empty contour");
  return commands;
}

type Box=z.infer<typeof box>;
type Rig=z.infer<typeof rig>;
function prepare(a:Rig["actors"][number],n:number,run?:ModelRun){
  const parts=a.parts.map(p=>{
    const start=parsePath(p.path),end=p.morph?parsePath(p.morph):start;
    if(start.length!==end.length || start.some((c,i)=>end[i].verb!==c.verb))throw Error("Mismatched morph commands");
    return {...p,start,end};
  });
  const active=a.to || a.parts.some(p=>p.morph);
  let poses=Array<number>(n).fill(0);
  if(active && run){
    const s=run.signals.find(s=>s.key===a.signal);
    if(!s)throw Error("Bind moving actors to a signal");
    const values=run.frames.map((_,i)=>s.values[i*run.stride]);
    const lo=Math.min(...values),span=Math.max(...values)-lo;
    if(!span)throw Error("Stationary driver");
    poses=values.map(v=>(v-lo)/span);
  }else if(active){
    if(!a.poses || a.poses.length!==n)throw Error("Use one progress value per step");
    poses=a.poses;
  }
  const boxes=poses.map(t=>a.box.map((v,j)=>v+((a.to??a.box)[j]-v)*t) as Box);
  return {...a,parts,poses,boxes};
}

type Prepared=ReturnType<typeof prepare>;
function drawWorld(view:Studio,plan:Rig,run?:ModelRun){
  const actors=plan.actors.map(a=>prepare(a,view.frames.length,run));
  const lookup=new Map(actors.map(a=>[a.id,a]));
  if(lookup.size!==actors.length || lookup.has("wide") || actors.reduce((n,a)=>n+a.parts.length,0)>28)
    throw Error("Use distinct ids and fewer parts");
  const boxes=actors.flatMap(a=>a.boxes);
  const left=Math.min(...boxes.map(b=>b[0])),top=Math.min(...boxes.map(b=>b[1]));
  const w=Math.max(...boxes.map(b=>b[0]+b[2]))-left,h=Math.max(...boxes.map(b=>b[1]+b[3]))-top;
  const fit=Math.min(438/w,190/h);
  for(const actor of actors)actor.boxes=actor.boxes.map(([x,y,u,v])=>
    [240+(x-left-w/2)*fit,120+(y-top-h/2)*fit,u*fit,v*fit]);
  for(const [i,frame] of view.frames.entries()){
    const draw=pen(frame);
    const at=(a:Prepared,x:number,y:number)=>{
      const [l,t,w,h]=a.boxes[i];
      return [round(l+w*x/100),round(t+h*y/100)] as const;
    };
    for(const a of actors){
      const t=a.poses[i];
      for(const [j,p] of a.parts.entries()){
        const d=p.start.map(({verb,values},k)=>{
          const coords=values.map((v,m)=>v+(p.end[k].values[m]-v)*t);
          const points=[];
          for(let l=0;l<coords.length;l+=2)points.push(...at(a,coords[l],coords[l+1]));
          return verb+points.join(" ");
        }).join(" ");
        draw.path("art-"+a.id+"_p"+j,d,p.color,p.stroke??0);
      }
    }
    for(const [j,link] of (plan.joints??[]).entries()){
      const a=lookup.get(link.from),b=lookup.get(link.to);
      if(!a || !b || a===b)throw Error("Unknown or self joint");
      const u=at(a,...link.a),v=at(b,...link.b);
      const tag="art-joint-"+j;
      const ink=legibleInk(link.color,view.background);
      draw.line(tag,...u,...v,ink,3);
      draw.dot(tag+"-a",...u,4,ink);
      draw.dot(tag+"-b",...v,4,ink);
    }
  }
  const geometry=view.frames.map(f=>JSON.stringify(f.filter(m=>m[0]==="path")));
  if(geometry.every(s=>s===geometry[0]))throw Error("Show a changing mechanism");
  // Keep a name on one side through its complete sweep. Reserve the swept
  // bounds of other labels so intermediate poses cannot exchange places.
  const placed:Box[]=[];
  const overlaps=([x,y,w,h]:Box,[u,v,p,q]:Box)=>x<u+p && u<x+w && y<v+q && v<y+h;
  for(const a of actors){
    if(!a.label)continue;
    const width=[...a.label].reduce((sum,c)=>sum+(c.charCodeAt(0)>127?10:6),4);
    for(const side of [1,-1,2,-2]){
      const poses=a.boxes.map(([x,y,w,h])=>{
        const u=Math.min(477-width/2,Math.max(3+width/2,x+w/2+(Math.abs(side)===2?Math.sign(side)*(w/2+width/2+5):0)));
        const v=y+h/2+(Math.abs(side)===1?side*(h/2+12):0);
        return [u,v];
      });
      const x=Math.min(...poses.map(p=>p[0])),y=Math.min(...poses.map(p=>p[1]));
      const sweep:Box=[x-width/2,y-7,Math.max(...poses.map(p=>p[0]))-x+width,Math.max(...poses.map(p=>p[1]))-y+14];
      if(sweep[1]<1 || sweep[1]+sweep[3]>239 || placed.some(b=>overlaps(b,sweep)) ||
        poses.some(([x,y],i)=>actors.some(b=>overlaps([x-width/2,y-7,width,14],b.boxes[i]))))continue;
      placed.push(sweep);
      poses.forEach(([x,y],i)=>pen(view.frames[i]).text("art-"+a.id+"_name",x,y,a.label!,"#eff8ff",10));
      break;
    }
  }
}

export function spatialFilm(input:unknown,baseline?:{source:Studio;run:ModelRun;paired:boolean}){
  const plan=baseline?measuredRig.parse(input):story.parse(input);
  const scene=baseline?drawing(baseline.source.title,baseline.source.steps):
    "title" in plan?drawing(plan.title,plan.steps):undefined;
  if(!scene)throw Error("Missing cue sequence");
  const design="rig" in plan?plan.rig:plan;
  if(design.paper && luminance(design.paper.length===4?design.paper.replace(/[^#]/g,c=>c+c):design.paper)<.09)
    scene.background=design.paper;
  if(baseline)scene.frames.forEach((frame,i)=>frame.push(...structuredClone(
    baseline.source.frames[i].filter(m=>m[1].startsWith("v-")))));
  drawWorld(scene,design,baseline?.run);
  const composed=composeFilm(scene,baseline?.run,{shots:design.shots,spatial:true},baseline?.paired??false);
  if(!composed)throw Error("Simplify the mechanism or separate its labels");
  return composed;
}
