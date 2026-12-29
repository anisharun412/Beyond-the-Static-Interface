import {z} from "zod";
import type {Part,Shot} from "./storyboard.ts";

// Only offer this smaller contract after a rejected free-form submission.
// The model owns the case silhouette, materials, proportions and explanation.
// The compiler supplies identities, mounting points and a calibrated joint.
const color=z.string().regex(/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i);
const line=(n:number)=>z.string().trim().min(1).max(n).regex(/^[^\r\n<>{}]+$/);
const study=z.strictObject({
  title:line(80),overview:line(180),cutaway:line(180),action:line(180),
  paper:color,frame:color,metal:color,highlight:color,detail:color,
  perimeter:z.array(z.array(z.number().min(0).max(100)).length(2)).min(4).max(14),
  width:z.number().min(3).max(9)
});

export function instrumentKind(q:string){
  if(/\b(?:side view|profile|exploded|compare|deform\w*|multiple|pair of|digital)\b/i.test(q))return;
  if(!/\b(?:cutaway|cross[ -]section)\b/i.test(q) || !/\bclose[ -]?up\b/i.test(q))return;
  if(/\bmagnetic compass\b/i.test(q) && /\bneedle\b/i.test(q) && /\bfixed scale\b/i.test(q))return "compass";
  if(/\bdot[ -]matrix\b/i.test(q) && /\bpin\b/i.test(q) && /\bribbon\b/i.test(q))return "pin";
}

export function instrumentRepair(q:string){
  const kind=instrumentKind(q);
  if(!kind)return;
  const {$schema:_,...parameters}=z.toJSONSchema(study,{target:"draft-7"});
  const brief="The previous illustration failed. Use the new compact direct_mechanism tool. Omit parts and shots. "+
    "Design a distinctive enclosing case as perimeter, 6 to 12 ordered [x,y] pairs in a 0..100 square. Use contrasting hex colors. Choose width from 3 to 9. "+
    "Write three short captions, one sentence each. Explain the cause in action. No measurements or drawing instructions. "+
    (kind==="compass"?"Overview: stationary compass case. Cutaway: needle rests on a central jewel over a graduated scale. Action: a displaced magnetic needle swings and settles, carrying the highlighted north tip. The scale and bearing stay fixed.":
      "Overview: the pin starts clear of the ribbon. Cutaway: a coil drives the armature and pin forward together. Action: the pin hits the ribbon against paper, leaving a dot, and retracts. No pivot or moving housing.");
  return {brief,tool:{type:"function",function:{name:"direct_mechanism",parameters,
    description:"Illustrate one "+kind+" with a custom case, a supported assembly and synchronized captions."}}};
}

export function expandInstrument(input:unknown,prompt:string){
  if(!input || typeof input!=="object" || !("perimeter" in input) || "parts" in input)return input;
  const kind=instrumentKind(prompt);
  if(!kind)return input;
  const p=study.parse(input),parts:Part[]=[];
  const add=(id:string,label:string,path:string,color:string,role:Part["role"]="inside",extra:Partial<Part>={})=>
    parts.push({id,label,path,color,role,...extra});
  const xs=p.perimeter.map(v=>v[0]),ys=p.perimeter.map(v=>v[1]);
  const fit=(x:number,values:number[],a:number,b:number)=>{
    const l=Math.min(...values),r=Math.max(...values);
    if(r-l<2)throw Error("Invalid local contour");
    return Math.round(a+(b-a)*(x-l)/(r-l));
  };
  const dial=kind==="compass",w=Math.round(p.width);
  const shell=p.perimeter.map(([x,y],i)=>(i?"L":"M")+fit(x,xs,2,dial?98:72)+" "+fit(y,ys,dial?2:14,dial?98:86)).join("")+"Z";
  add("case",dial?"Compass case":"Print head",shell,p.frame,"shell");
  let shots:Shot[];
  const wide:Shot={view:"wide",focus:"case",caption:p.overview};
  if(dial){
    const at=(r:number,n:number)=>Math.round(50+r*Math.sin(n*Math.PI/12))+" "+Math.round(50-r*Math.cos(n*Math.PI/12));
    const ticks=Array.from({length:12},(_,i)=>"M"+at(i%3===0?33:38,2*i)+"L"+at(42,2*i)).join("");
    add("scale","Fixed scale",ticks,p.detail,"body",{stroke:1.8});
    add("needle","Magnetic needle","M50 15L"+(50+w)+" 50L50 85L"+(50-w)+" 50Z",p.metal);
    add("tip","North tip","M50 15L"+(50+Math.ceil(w/2))+" 32L"+(50-Math.ceil(w/2))+" 32Z",p.highlight,"inside",{mountedOn:"needle"});
    add("pivot","Fixed bearing","M46 46H54V54H46Z",p.detail,"inside",{roundFace:true});
    shots=[wide,{view:"section",focus:"pivot",caption:p.cutaway},
      {view:"close",focus:"needle",motion:"swing",caption:p.action}];
  }else{
    add("coil","Drive coil","M10 30H28V70H10ZM13 35H25V65H13Z",p.detail);
    add("arm","Armature","M30 34H39L43 41V59L39 66H30Z",p.metal);
    add("pin","Print pin","M43 "+(50-w)+"L65 "+(50-w)+"L69 48V52L65 "+(50+w)+"L43 "+(50+w)+"Z",p.highlight);
    add("ribbon","Ink ribbon","M76 25H80V75H76Z",p.detail,"body");
    add("paper","Paper","M80 15H90V85H80Z",p.metal,"body");
    add("dot","Printed dot","M81 47H84V53H81Z",p.detail,"body");
    shots=[wide,{view:"section",focus:"arm",motion:"slide",axis:"x",together:["pin"],caption:p.cutaway},
      {view:"close",focus:"pin",axis:"x",motion:"slide",meet:"ribbon",backing:"paper",reveal:"dot",caption:p.action}];
  }
  return {title:p.title,paper:p.paper,square:dial,parts,shots};
}
