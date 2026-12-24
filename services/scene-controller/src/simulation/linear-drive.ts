import {z} from "zod";
import {legibleInk} from "./visual-critic.ts";
import {opposedQuestion} from "./relationships.ts";

type Mode="paired"|"press"|"return";
export const springReturn=(text:string)=>/\bsolenoid\b/i.test(text) &&
  /\b(?:return spring|spring return|spring push(?:es)? .*back)\b/i.test(text) &&
  !/\b(?:extension spring|tension spring|relay|rotary|torsion|without|no spring)\b/i.test(text);

// Only choose the constrained authoring tool for a supported mechanism.
// Named transmissions and competing geometries stay with free authoring.
export function linearMode(text:string):Mode|undefined{
  if(/\b(?:gear\w*|rack|pinion|rotary|toggle|lever|linkage|hinge\w*|cam|screw|scissor\w*|single piston|one piston|horizontal press|bottom.up|freeform)\b/i.test(text))return;
  if(springReturn(text))return "return";
  if(opposedQuestion(text) && /\bpneumatic\b/i.test(text))return "paired";
  if(/\bhydraulic press\b/i.test(text) && /\b(?:platen|ram)\b/i.test(text) &&
    /\b(?:lower|down|descend)\w*\b/i.test(text) && /\b(?:sheet|workpiece|die)\b/i.test(text))return "press";
}

export function linearGuide(mode:Mode){
  const context=mode==="paired"?
    "Illustrate one possible pneumatic design with two opposed cylinders driving jaws toward the stationary workpiece. The same housing and jaw art appears on both sides. Name the slider Jaw. No rack or gears.":
    mode==="press"?
    "Vertical hydraulic press. The cylinder drives the platen down onto a separate flat sheet on a fixed die. Load is the lower die only. The solver draws the sheet. Explain clamping and release. No deformation, cutting or bending.":
    "The magnetic housing pulls a flange inward on its shaft. The spring between the housing and flange compresses and then returns it. Show windings on the housing. No separate load.";
  return context+" Give a title and exactly four short steps: open at rest, actuate to contact or compression, hold, release to rest. Describe the end of each step. No measured pressure, force or speed. "+
    "Give each surface a short label, base hex color and one or two distinctive details. Choose a port, winding or edge detail. Keep contact faces clear. Use linework, solid or section treatment. The solver supplies the faces, sliding rods, seats and timing. "+
    " Choose an original housing profile using 4 to 7 full widths from 44 to 100 percent at equal intervals from rear to shaft. Shape a distinct silhouette. Choose a paper and materials for THIS subject. Contrast the moving part with its support. Name one component per label. Tell why each change follows from the previous one."+
    " Drive travel and rodWidth are in world units. Use only the fields in the tool. Never supply positions, actor ids or joints.";
}

const color=z.string().regex(/^#(?:[\da-f]{3}|[\da-f]{6})$/i);
const label=z.string().trim().min(1).max(16).regex(/^[^\r\n{}]+$/);
const surface=z.strictObject({label,color,details:z.array(z.unknown()).max(3).optional()});
const drive=z.strictObject({
  profile:z.array(z.number().min(44).max(100)).min(4).max(7).optional(),
  housing:surface,slider:surface,load:surface.optional(),
  axis:z.enum(["horizontal","vertical"]).optional(),
  travel:z.number().min(16).max(60).optional(),rodWidth:z.number().min(6).max(22).optional(),
  housingWidth:z.number().min(48).max(150).optional(),sliderWidth:z.number().min(40).max(160).optional(),
  finish:z.enum(["section","linework","solid"]).optional(),rod:color,paper:color
});
export function linearSchema(mode:Mode,outline:z.ZodType){
  const painted=surface.extend({details:z.array(outline).max(3).optional()});
  const schema=drive.extend({housing:painted,slider:painted,load:painted});
  const shape=mode==="return"?schema.omit({load:true}):schema;
  return mode==="press"?shape.omit({axis:true}):shape;
}

function grounded(steps:string[],mode:Mode){
  const fallback={
    paired:["The jaws are apart on opposite sides of the workpiece.","Air drives the rods inward until both jaws touch the workpiece.","Both jaws stay in contact while the cylinders hold position.","The rods retract and the jaws clear the workpiece."],
    press:["The platen is raised above the sheet.","The ram extends downward until the platen meets the sheet.","The platen holds the sheet against the fixed die.","The ram retracts and lifts the platen clear."],
    return:["The flange is out and the return spring is extended.","Magnetic attraction pulls the flange toward the housing, compressing the spring.","The energized coil holds the shaft in with the spring compressed.","Power is removed and the spring pushes the flange back out."]
  }[mode];
  return steps.map((s,i)=>{
    const held=i===1 || i===2;
    const invented=/\b(?:pinion|rack|gearbox|gear teeth|camshaft|rotating screw|full pressure|maximum force)\b|\d\s*(?:psi|bar|kpa|mpa|newtons?|mm\/s)\b/i;
    const mismatch=mode==="return"?
      (held?/\bspring (?:is |stays )?(?:extended|expands|relaxed)\b/i:/\bspring (?:is |stays )?compressed\b/i):
      mode==="press"?(held?/\b(?:ram|platen) (?:is |stays )?(?:raised|retracts|rises|lifts)\b/i:/\bplaten (?:is |stays )?(?:pressing|clamping|lowered)\b/i):
      (held?/\bjaws (?:move apart|open|retract|release)\b/i:/\bjaws (?:close|grip|clamp)\b/i);
    const deformation=mode==="press" && /\b(?:conform\w*|deform\w*|bend\w*|bent|mould\w*|mold\w*|stamp\w*|punch\w*|die pocket|plastic flow|form(?:s|ed|ing)? (?:the|a) sheet)\b/i.test(s);
    return invented.test(s) || mismatch.test(s) || deformation?fallback[i]:s;
  });
}

// A moving solid and its rod share one translation. The rod is always
// longer than the largest opening, and its far end stays within the bore.
// The same construction works on either side of either axis.
export function linearLayout(input:unknown,mode:Mode,steps:string[],normalize:(p:unknown)=>unknown){
  const d=drive.parse(input);
  const paired=mode==="paired",pull=mode==="return",vertical=mode==="press" || d.axis==="vertical";
  if(pull===!!d.load || (mode==="press" && d.axis==="horizontal"))throw Error("Invalid drive load");
  const travel=d.travel??36,thickness=d.rodWidth??14;
  const bodyLength=travel+36,bodyWidth=Math.max(d.housingWidth??(paired?74:116),
    d.profile?(thickness+4)*100/Math.min(...d.profile):0);
  const headLength=mode==="press"?16:24,headWidth=d.sliderWidth??(mode==="press"?152:90);
  const loadLength=mode==="press"?34:66,loadWidth=mode==="press"?178:74;
  const rest=18,seat=14,span=rest+travel+seat;
  const box=(center:number,length:number,width:number)=>vertical?
    [240-width/2,120+center-length/2,width,length]:[240+center-length/2,120-width/2,length,width];
  const along=(x:number,y:number,w:number,h:number)=>vertical?[y,x,h,w]:[x,y,w,h];
  const paint=(s:z.infer<typeof surface>)=>{
    const ink=legibleInk(s.color,d.paper);
    // Mirror across the bore, then orient the radial section along the
    // actual stroke. Keep both end faces flat and centred on the shaft.
    const section=d.profile?.map((width,i)=>[100*i/(d.profile!.length-1),(100-width)/2]);
    const silhouette=section && [...section,...[...section].reverse().map(([x,y])=>[x,100-y])]
      .map(([x,y],i)=>(i?"L":"M")+(vertical?[y,x]:[x,y]).map(v=>Number(v.toFixed(2))).join(" ")).join(" ")+" Z";
    const base:unknown[]=[s===d.housing && silhouette?{path:silhouette,color:ink}:s===d.housing?
      {path:"M7 0 H93 L100 7 V93 L93 100 H7 L0 93 V7 Z",color:ink}:
      {rect:[0,0,100,100],color:ink}];
    if(d.finish==="linework")base.push({rect:[4,4,92,92],color:d.paper});
    const layers=(s.details??[]).map(normalize);
    // Preserve the authored winding or section instead of superimposing
    // another set of lines on it. Reserve a narrow edge for default hatching.
    if(d.finish==="section" && s===d.housing && !layers.some(p=>p && typeof p==="object" && "hatch" in p))
      base.push({hatch:[3,6,94,14,7,18],color:legibleInk(d.paper,ink)});
    return [...base,...layers];
  };
  const actors:Record<string,unknown>[]=[],joints:Record<string,unknown>[]=[];
  if(d.load){
    const center=paired?0:(bodyLength+rest+travel+headLength)/2;
    const sheet=paired?0:6;
    actors.push({id:"load",box:box(center+sheet/2,loadLength-sheet,loadWidth),
      label:!paired && /\b(?:sheet|stock|workpiece|platen|ram)\b/i.test(d.load.label)?"Lower die":d.load.label,parts:paint(d.load)});
    if(sheet){
      const die=legibleInk(d.load.color,d.paper);
      const stock=legibleInk("#d56125",die);
      actors.push({id:"sheet",box:box(center-(loadLength-sheet)/2,sheet,loadWidth+22),
        label:"Sheet",parts:[{rect:[0,0,100,100],color:stock},
          {rect:[0,34,100,32],color:legibleInk("#bd5523",stock)}]});
    }
  }
  for(const sign of paired?[-1,1]:[-1]){
    const suffix=sign>0?"B":"A",housing="housing"+suffix,head="head"+suffix;
    const near=paired?loadLength/2:pull?0:(loadLength-bodyLength-rest-travel-headLength)/2;
    const headRest=near+(pull?0:travel)+headLength/2;
    const face=headRest+headLength/2+rest+(pull?travel:0);
    const side=vertical?(sign<0?"top":"bottom"):(sign<0?"left":"right");
    const target=pull?housing:paired?"load":"sheet";
    const gaps=pull?[rest+travel,rest,rest,rest+travel]:[travel,0,0,travel];
    const dock={target,side:pull?(vertical?"bottom":"right"):side,gaps};
    const rodCenter=sign*(headRest+headLength/2+span/2);
    const shaft=legibleInk(d.rod,d.paper);
    const rodParts=[{rect:[0,0,100,100],color:shaft}];
    // Leave room for all authored details even at the 28-layer limit.
    if(!paired || (d.load?.details?.length??0)<3)
      rodParts.push({rect:along(0,14,100,13),color:legibleInk(d.paper,shaft)});
    actors.push(
      {id:"rod"+suffix,box:box(rodCenter,span,thickness),follow:head,parts:rodParts},
      {id:housing,box:box(sign*(face+bodyLength/2),bodyLength,bodyWidth),
        label:sign<0?d.housing.label:undefined,parts:paint(d.housing)},
      {id:head,box:box(sign*headRest,headLength,headWidth),dock,
        label:sign<0?(d.slider.label.toLowerCase()===d.housing.label.toLowerCase()?
          (paired?"Jaw":pull?"Flange":"Platen"):d.slider.label):undefined,parts:paint(d.slider)});
    if(pull)joints.push({from:housing,to:head,spring:true,a:[100,50],b:[0,50],color:legibleInk(d.paper,shaft)});
  }
  return {profile:d.profile && {axis:vertical?1:0,width:Math.min(...d.profile)},
    steps:grounded(steps,mode),rig:{actors,joints,paper:d.paper,shots:["wide","headA",pull?"housingA":"load","wide"]}};
}
