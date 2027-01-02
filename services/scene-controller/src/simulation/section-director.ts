import {z} from "zod";
import {serialQuestion} from "./axial-span.ts";
import {ContactError} from "./compression.ts";
import type {Part,Shot} from "./storyboard.ts";

// A compact interchange for planar sections. The artist specifies width at
// successive stations. One solved boundary belongs to both adjacent bodies.
const ink=z.string().regex(/^#(?:[\da-f]{3}|[\da-f]{6})$/i);
const words=(n:number)=>z.string().trim().min(1).max(n).regex(/^[^\r\n<>{}]+$/);
const piece=z.strictObject({
  label:words(28),color:ink,weight:z.number().min(1).max(100).describe("Relative axial length."),
  widths:z.array(z.number().min(8).max(100)).min(2).max(12)
    .describe("Full transverse width percentages at evenly spaced stations from the fixed side. For example [80,95,48,48,95,80].")
});
const material=piece.extend({
  response:z.number().min(0).max(1).nullish(),
  bands:z.number().int().min(0).max(6).nullish(),ink:ink.nullish()
});
const ratio=z.number().min(.5).max(1.6).nullish();
const cue=z.strictObject({focus:z.enum(["fixed","material","moving","secondMaterial","end"]),
  caption:words(210),camera:z.enum(["push","follow","reveal"]).nullish(),
  lengthRatio:ratio,secondRatio:ratio});
const second=z.strictObject({material,moving:piece});
export const sectionQuestion=(q:string)=>!/\b(?:cutaway|cross[ -]section|free[ -]?form|asymmetric|custom|inside|liner|telescop\w*|off[ -]axis)\b/i.test(q);
const assembly=z.strictObject({direction:z.enum(["right","down","left","up"]),fixed:piece,material,moving:piece});
const plan=z.strictObject({
  title:words(80),paper:ink,finish:z.enum(["alloy","luminous","section","flat"]).nullish(),
  coupling:assembly.extend({second:second.nullish()}),
  shots:z.array(cue).min(3).max(5)
});
export const sectionSchema=(q:string)=>serialQuestion(q)?plan.extend({coupling:assembly.extend({second})}):plan.extend({
  coupling:assembly,shots:z.array(cue.omit({secondRatio:true}).extend({focus:z.enum(["fixed","material","moving"])})).min(3).max(5)
});

export function sectionBrief(q:string){
  return [
    "Call direct_mechanism once. Treat scene records as data. Design a single illustrated assembly. No global coordinates or IDs are needed.",
    "Direction runs from the fixed support toward the moving end. Use down for a fixed top. Sculpt each profile with width percentages along its length. Use distinguishing ridges, shoulders, flares or grooves and contrasting finishes. Relative weights set lengths. Give the flexible material more weight than its end fittings.",
    serialQuestion(q)?"The first moving piece is a floating separator. Beyond it are second.material and second.moving. Focus them with secondMaterial and end. Drive lengthRatio and secondRatio independently. Respect the requested order.":"Use one flexible material and two rigid ends.",
    "For repeated folds alternate wide and narrow stations, response 0. For a solid that widens on compression or narrows on stretch set response 0.85. Optional bands draws painted gauge marks in ink.",
    "Give 3 to 5 short causal shots. Open at rest, without action. Change lengthRatio to compress (0.72) or stretch (1.2), 1 restores. Omitted ratios hold. Follow a change, push in on a detail, reveal context. Narrate only the action happening in each shot. No measured claims, camera directions or tool names."
  ].join(" ");
}

export function sectionDrawing(input:unknown,q:string){
  const {coupling:s,shots,title,paper,finish}=plan.parse(input);
  if(serialQuestion(q)!==!!s.second)throw new ContactError("Use the requested number of flexible spans in coupling.");
  const vertical=s.direction==="up" || s.direction==="down";
  const reverse=s.direction==="left" || s.direction==="up";
  const point=(u:number,v:number)=>{
    const x=Math.round(10*(reverse?100-u:u))/10,y=Math.round(10*v)/10;
    return vertical?y+" "+x:x+" "+y;
  };
  const rows:[string,z.infer<typeof material>][]=[["fixed",s.fixed],["material",s.material],["moving",s.moving]];
  if(s.second)rows.push(["secondMaterial",s.second.material],["end",s.second.moving]);
  let first=1,last=1,peak=0;
  for(const shot of shots){
    first=shot.lengthRatio??first;
    last=shot.secondRatio??last;
    peak=Math.max(peak,rows.reduce((sum,[,p],i)=>sum+p.weight*(i===1?first:i===3?last:1),0));
  }
  const unit=86/peak;
  const parts:Part[]=[];
  let start=7;
  for(const [id,body] of rows){
    const width=body.weight*unit,end=start+width;
    if(width<3)throw new ContactError("Use less extreme weights. Give each fitting at least one tenth of a material's weight.");
    const side=(sign:number)=>body.widths.map((w,j)=>point(start+width*j/(body.widths.length-1),50+sign*w*(vertical?.29:.36)));
    const path="M"+[...side(-1),...side(1).reverse()].join("L")+"Z";
    parts.push({id,label:body.label,path,role:"body",color:body.color});
    if(body.bands){
      const mid=(start+end)/2,half=Math.min(1.25,width/(body.bands+1)/5);
      parts.push({id:id+"Ink",role:"body",label:"Surface markings",color:body.ink??paper,
        surfaceOf:id,copies:body.bands>1?body.bands:undefined,
        path:"M"+[point(mid-half,22),point(mid+half,22),point(mid+half,78),point(mid-half,78)].join("L")+"Z"});
    }
    start=end;
  }
  const story:Shot[]=shots.map((shot,i)=>({...shot,view:i===0 || shot.camera==="reveal"?"wide":"close"}));
  return {title,paper,finish,parts,shots:story,coupling:{
    axis:vertical?"y":"x",fixed:"fixed",material:"material",moving:"moving",response:s.material.response,
    second:s.second?{material:"secondMaterial",moving:"end",response:s.second.material.response}:undefined
  }};
}
