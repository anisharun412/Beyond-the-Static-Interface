import {z} from "zod";
import type {Studio} from "@ls/catalog";
import {direction} from "./film-design.ts";
import {winding} from "./winding.ts";
import {round} from "./art.ts";
import {reviewPaint,subjectOf} from "./paint-review.ts";
import {extent} from "./film-composition.ts";

// A noun can name a machine without asking for its kinematics. Use the
// measured change to distinguish a material study from a linkage or flow.
export function materialQuestion(text:string){
  return /\b(?:temperature|heat|thermal|cooling|cools?|heats?|brightness|luminance|intensity|glow|magneti[sz]ation|radiation|light output|irradiance|humidity|concentration|corrosion|density|damping|vibration amplitude)\b/i.test(text) &&
    !/\b(?:thermometer|tanks?|transfer(?:s|ring)? (?:to|from)|pumping|rotat\w*|clockwise|angular|slides?|sliding|displacement|linkage|piston|contact|velocity|torque|position|shaft|travel|hinge|trajectory|gear train|side.by.side|chart only|plot only|graph only)\b/i.test(text);
}

export const studyGuide=[
  "Paint the actual subject in film.drawing with 2-5 layers, back to front, 6-14 parts total. Each layer has id and parts. Each part needs kind, hex color and geometry.",
  "Invent the silhouette before adding detail. Use a 480 by 174 world, x 6..474 y 6..168. Shape the composition around the cause. Reserve the highest contrast for the exposed changing surface. Mark expendable scenery optional:true.",
  "Rect and disc box=[left,top,width,height]. Line box=[x1,y1,x2,y2]. Size sets rect corner radius or line width. For path use absolute M L Q C Z and close fills with Z.",
  "Only dots, ribs and helix take count. Dots box is an orbit, count 3..10, size 1..6. Helix box spans a winding of 3..9 turns along the longer side.",
  "Bind signal on the visible material for light at higher readings. Pulse with a box gives a changing halo behind it. Layer signal with dx or dy moves the layer from minimum to maximum. Keep stationary solids fixed.",
  "Use shots with layer IDs for cause and consequence between wide shots. Optional readouts by signal at x,y on 480 by 240. Leave space for readings. No labels, arrows, charts or gauges. Omit unused fields."
].join(" ");

// One repair stamp becomes one layer. The director, artist and layer
// compiler must agree even when all twelve stamps are present.
const maxLayers=12;
const coord=z.number().min(0).max(480);
const color=z.string().regex(/^#(?:[\da-fA-F]{3}|[\da-fA-F]{6})$/);
function contract(keys?:string[]){
  const signal=(keys?z.enum(keys):z.string().regex(/^[a-zA-Z]\w{0,19}$/)).optional();
  const part=z.strictObject({
    kind:z.enum(["rect","disc","line","path","pulse","dots","ribs","helix"]),color,signal,
    box:z.array(coord).length(4).optional(),path:z.string().min(1).max(300).optional(),
    size:z.number().min(0).max(60).optional(),count:z.number().int().min(3).max(10).optional(),
    repeat:z.tuple([z.number().int().min(2).max(10),z.number().min(-460).max(460),
      z.number().min(-160).max(160)]).optional()
  });
  const layer=z.strictObject({id:z.string().regex(/^[a-zA-Z][\w-]{0,14}$/),
    parts:z.array(part).min(1).max(20),signal,optional:z.boolean().optional(),
    dx:z.number().min(-400).max(400).optional(),dy:z.number().min(-150).max(150).optional()});
  return direction.extend({paper:color.optional(),finish:z.enum(["alloy","luminous","section","flat"]).optional(),
    drawing:z.array(layer).min(1).max(maxLayers)});
}
export function studyParameters(keys?:string[]){
  const {$schema:_,...parameters}=z.toJSONSchema(contract(keys),{target:"draft-7"});
  return parameters;
}

// Use a different encoding on repair. A single flat paint list avoids
// repeating invalid references, nested paths or optional camera fields.
const stamp=z.strictObject({
  kind:z.enum(["rect","disc","dots","halo"]),box:z.array(coord).length(4),color,
  lit:z.boolean()
});
const sketch=z.strictObject({drawing:z.array(stamp).min(4).max(maxLayers)});
export const repairParameters=z.toJSONSchema(sketch,{target:"draft-7"});
export const repairGuide="Paint one recognizable object in 6-10 flat stamps, back to front. Use drawing only. Example stamp: {\"kind\":\"rect\",\"box\":[65,55,350,64],\"color\":\"#e39357\",\"lit\":true}. Use only rect, disc, halo and dots. Each box is [left,top,width,height] on a 480 by 174 canvas. Leave 8 units of margin. For a detailed face use distinct overlapping shapes. Disc uses a square box. Dots draws eight small details around an oval. Halo is a changing glow behind the solid subject. Set lit true on the visible active material and false on fixed features. The controller animates illumination using the supplied reading. No labels or gauges.";

export function repairSketch(input:unknown,key:string){
  const {drawing}=sketch.parse(normalizeFields(input));
  return {drawing:drawing.map(({kind,box,color,lit},i)=>({
    id:"face"+i,parts:[{kind:kind==="halo"?"pulse":kind,box,color,
      ...(kind==="dots"?{count:8,size:3}:{}),...(lit || kind==="halo"?{signal:key}:{})}]
  }))};
}

// Some adapters emit null for unused optional fields or re-label
// primitives. Normalize only equivalent box-based paint operations.
function normalizeFields(input:unknown){
  if(!input || typeof input!=="object" || !("drawing" in input) || !Array.isArray(input.drawing))return input;
  const shape=(value:unknown)=>{
    if(!value || typeof value!=="object" || Array.isArray(value))return value;
    const part={...value} as Record<string,unknown>;
    if(Array.isArray(part.box)){
      if(part.kind==="rectangle")part.kind="rect";
      if(part.kind==="circle")part.kind="disc";
      const alias=part.kind==="rect"?"radius":part.kind==="line"?"width":undefined;
      if(alias && alias in part && part.size==null){
        part.size=part[alias];
        delete part[alias];
      }
    }
    for(const k of ["box","path","signal","size","count","repeat"])if(part[k]===null)delete part[k];
    return part;
  };
  return {...input,drawing:input.drawing.map(layer=>{
    if(!layer || !Array.isArray(layer.parts))return shape(layer);
    const normalized={...layer,parts:layer.parts.map(shape)};
    for(const k of ["signal","optional","dx","dy"])if(normalized[k]===null)delete normalized[k];
    return normalized;
  })};
}

// Translate a motif in world units. The first instance counts toward the
// budget. Keep each copy individually addressable and bound to its signal.
type Study=z.infer<ReturnType<typeof contract>>;
function motif(part:Study["drawing"][number]["parts"][number]){
  const {repeat,...item}=part;
  if(!repeat)return [item];
  const [n,dx,dy]=repeat;
  if(Math.hypot(dx,dy)<2 || !["rect","disc","line","path"].includes(item.kind) || item.count)
    throw Error("repeat");
  return Array.from({length:n},(_,i)=>{
    const shift=(v:number,j:number)=>round(v+i*(j%2?dy:dx));
    if(item.kind==="path"){
      if(item.box || !item.path || !/^[MLCQZ\d.,\s]+$/.test(item.path) || /\d*\.\d*\./.test(item.path))throw Error("shape");
      let j=0;
      const path=item.path.replace(/\d+(?:\.\d*)?|\.\d+/g,s=>{
        const v=shift(Number(s),j);
        if(!(v>=0 && v<=(j++%2?174:480)))throw Error("shape");
        return String(v);
      });
      if(j%2)throw Error("shape");
      return {...item,path};
    }
    if(!item.box || item.path)throw Error("shape");
    const box=item.box.map((v,j)=>j<2 || item.kind==="line"?shift(v,j):v);
    const [x,y,w,h]=box;
    if(Math.min(...box)<0 || x>480 || y>174 ||
      (item.kind==="line"?w>480 || h>174:x+w>480 || y+h>174))throw Error("shape");
    return {...item,box};
  });
}

// Expand repetitions before the shared shape, binding and viewport checks.
// Never truncate a pattern or use a generated expression as executable code.
function expandStudy(input:unknown){
  // Shot targets are independent camera hints. A malformed optional shot
  // list should not discard an otherwise valid figure.
  const schema=contract();
  const film=schema.extend({finish:schema.shape.finish.catch(undefined),
    shots:direction.shape.shots.catch(undefined),readouts:direction.shape.readouts.catch(undefined)}).parse(input);
  let total=0;
  return {...film,drawing:film.drawing.map(layer=>{
    const parts=[];
    for(const part of layer.parts.flatMap(motif)){
      const {kind,box,path,count,size=2,color,signal}=part;
      if(kind==="path"?(!path || box):(!box || path))throw Error("shape");
      if(kind==="helix"){
        if(!count)throw Error("repeat");
        parts.push(...winding(box!,count,color,signal,part.size));
      }else if(kind==="ribs"){
        // A repeated feature is one authoring operation. Its individual
        // marks remain addressable and share the same material binding.
        if(!count)throw Error("repeat");
        const [x,y,w,h]=box!;
        const pitch=w/count,thickness=part.size??round(pitch*.46);
        const base=round(Math.min(h*.24,pitch*.7));
        if(base<5 || thickness<4 || thickness>pitch-3 || h-base<thickness)throw Error("spacing");
        const join=round(y+h-base);
        parts.push({kind:"rect" as const,color,signal,box:[x,join,w,base]});
        for(let i=0;i<count;i++){
          parts.push({kind:"rect" as const,color,signal,
            box:[round(x+(i+.5)*pitch-thickness/2),y,thickness,round(join-y)]});
        }
      }else if(kind!=="dots"){
        if(count!==undefined)throw Error("count");
        parts.push(part);
      }else{
        if(!count || size<1 || size>6)throw Error("repeat");
        const [x,y,w,h]=box!;
        if(Math.min(w,h)*Math.sin(Math.PI/count)<=2*size)throw Error("overlap");
        for(let i=0;i<count;i++){
          const a=2*Math.PI*i/count;
          parts.push({kind:"disc",color,signal,box:[round(x+w*(1+Math.cos(a))/2-size),
            round(y+h*(1+Math.sin(a))/2-size),2*size,2*size]});
        }
      }
    }
    total+=parts.length;
    if(total>32 || parts.length>20)throw Error("density");
    return {...layer,parts};
  })};
}

// Retry only with independently optional scenery removed. An ambiguous ID
// or a malformed envelope must never authorize stripping a required layer.
export function materialLayers(input:unknown){
  input=normalizeFields(input);
  try{return {film:expandStudy(input),repaired:false};}
  catch(error){
    const list=z.object({drawing:z.array(z.object({id:z.string(),optional:z.boolean().optional()})
      .passthrough()).max(maxLayers)}).safeParse(input);
    if(!list.success)throw error;
    const {drawing}=list.data;
    if(new Set(drawing.map(l=>l.id)).size!==drawing.length)throw error;
    for(const layer of drawing.filter(l=>l.optional).reverse()){
      try{
        const film=expandStudy({...input as object,drawing:drawing.filter(l=>l!==layer)});
        return {film,repaired:true};
      }catch{ /* The next candidate also has to pass the entire contract. */ }
    }
    throw error;
  }
}

export function studyIssue(scene:Studio,question="",finned=false,evidence?:Parameters<typeof reviewPaint>[3]){
  const first=scene.frames[0].filter(m=>m[0]!=="text" && m[1].startsWith("art-"));
  if(first.length<4 || !finned && !first.some(m=>{
    const b=extent(m);
    return m[0]!=="line" && b.right-b.left>=32 && b.bottom-b.top>=28;
  }))return "sparse";
  return reviewPaint(scene,subjectOf(question),finned,evidence);
}

export function artCorrection(issue:string){
  switch(issue){
    case "sequence":return "A change disappeared or disagreed with the verified sequence. Keep the same exposed lit material visible at every step and use a fixed reference.";
    case "subject":return "Draw the actual subject, without separate bars. Show the active surface integrated into its housing. For a rotor use a large lit circular face with a central hub and bolt pattern.";
    case "sparse":return "Design a larger recognizable subject with internal structure, a fixed reference and distinct material layers.";
    case "covered":return "The state change was hidden. Expose the moving feature on the front surface or extend it past the silhouette.";
    case "bounds":case "geometry":return "Reduce the painted footprint and leave a margin throughout every pose.";
    case "signal":case "binding":case "motion":case "static":return "Bind the visible change to an exact supplied changing key. Keep a fixed reference.";
    case "layout":return "Keep the readout area clear. Do not draw text or cover indicators.";
    default:return "Return a complete illustration using the supplied schema. Prefer fewer, fully specified shapes.";
  }
}
