import {z} from "zod";
import {motionBinding} from "./motion-bindings.ts";
import type {Model} from "@ls/simulation";

// One declaration per shape. The broker supplies the motion target from
// the enclosing shape, so the specialist never has to repeat its ID.
const motion=motionBinding.omit({id:true});
const coord=z.number().min(0).max(480);
const shape=z.strictObject({
  id:motionBinding.shape.id,
  kind:z.enum(["rect","circle","line","path"]),
  color:z.string().regex(/^#(?:[\da-fA-F]{3}|[\da-fA-F]{6})$/),
  x:coord.optional(),y:coord.optional(),width:coord.optional(),height:coord.optional(),
  radius:coord.optional(),x2:coord.optional(),y2:coord.optional(),
  path:z.string().min(1).max(320).optional(),stroke:coord.optional(),
  motion:motion.optional()
});
const design=z.strictObject({parts:z.array(shape).min(1).max(32)});
const sheet=z.strictObject({drawing:z.string().min(1).max(8192),details:z.string().max(4096).optional()});
export function visualParameters(keys:string[]){
  const {$schema:_,...parameters}=z.toJSONSchema(sheet.extend({
    drawing:sheet.shape.drawing.describe("Complete moving object in 3-6 shapes. Separate shapes with semicolons. Signal keys: "+keys.join(", ")),
    details:sheet.shape.details.describe("Optional static decoration in the same syntax, up to 4 shapes.")
  }),{target:"draft-7"});
  return parameters;
}

// Decode a short line format into the same typed parts as structured calls.
// No expressions or implicit conversions of empty strings to zero.
function readDrawing(input:unknown){
  const {drawing,details}=sheet.parse(input);
  const number=(s:string)=>/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)?Number(s):NaN;
  const split=(s:string)=>s.split(/(?:\\n|[\r\n;])/).map(s=>s.trim()).filter(Boolean);
  const core=split(drawing);
  const lines=[...core,...split(details??"")];
  if(lines.length>32)throw Error("Too many shapes");
  return {parts:lines.map((line,i)=>{
    const [primitive,binding,...extra]=line.split("|");
    if(extra.length)throw Error("Multiple motion suffixes");
    const [kind,id,...args]=primitive.trim().split(/\s+/);
    if(i>=core.length && (binding!==undefined || kind==="level"))throw Error("Moving decoration");
    if(kind==="level"){
      if(args.length!==6 || binding!==undefined)throw Error("Invalid level");
      const [x,y,width,height,color,signal]=args;
      const high=number(height);
      return {kind:"rect",id,x:number(x),y:number(y),width:number(width),height:high,color,
        motion:{channel:"fillUp",signal,low:Math.min(4,high/4),high}};
    }
    const part:Record<string,unknown>={kind,id};
    if(kind==="path"){
      const [color,stroke,...path]=args;
      Object.assign(part,{color,stroke:number(stroke),path:path.join(" ")});
    }else{
      const fields=kind==="rect"?["x","y","width","height","color","radius"]:
        kind==="line"?["x","y","x2","y2","color","stroke"]:
        kind==="circle"?["x","y","radius","color"]:[];
      if(args.length>fields.length)throw Error("Extra shape field");
      args.forEach((arg,i)=>{part[fields[i]]=fields[i]==="color"?arg:number(arg);});
    }
    if(binding!==undefined){
      const [channel,signal,low,high,...companions]=binding.trim().split(/\s+/);
      part.motion={channel,signal,low:number(low),high:number(high),
        ...(companions.length?{companions}:{})};
    }
    return part;
  })};
}

const legacy=z.strictObject({art:z.array(z.array(z.union([z.string(),z.number()]))),
  bindings:z.array(motionBinding).optional()});

export function compileParts(input:unknown){
  if(input && typeof input==="object" && Object.hasOwn(input,"drawing"))input=readDrawing(input);
  if(!input || typeof input!=="object" || !Object.hasOwn(input,"parts"))return legacy.parse(input);
  const {parts}=design.parse(input);
  const art:NonNullable<Model["art"]>=[];
  const bindings:z.infer<typeof motionBinding>[]=[];
  const ids=new Set<string>();
  for(const part of parts){
    const {id,kind,color,motion:move,x,y,width,height,radius,x2,y2,path,stroke}=part;
    if(ids.has(id))throw Error("Duplicate shape ID");
    ids.add(id);
    // Never silently ignore a misplaced coordinate or a motion channel.
    const fields={rect:["x","y","width","height","radius"],circle:["x","y","radius"],
      line:["x","y","x2","y2","stroke"],path:["path","stroke"]}[kind];
    if(Object.keys(part).some(k=>!["id","kind","color","motion",...fields].includes(k)))
      throw Error("Unexpected shape field");
    if(kind==="rect" && x!==undefined && y!==undefined && width && height)
      art.push([kind,id,x,y,width,height,color,radius??0]);
    else if(kind==="circle" && x!==undefined && y!==undefined && radius)
      art.push([kind,id,x,y,radius,color]);
    else if(kind==="line" && x!==undefined && y!==undefined && x2!==undefined && y2!==undefined)
      art.push([kind,id,x,y,x2,y2,color,stroke??2]);
    else if(kind==="path" && path)
      art.push([kind,id,path,color,stroke??2]);
    else throw Error("Missing shape field");
    if(move)bindings.push({...move,id});
  }
  if(!bindings.length)throw Error("Missing motion");
  return {art,bindings};
}

// Only an explicitly separate decorative layer can be omitted. A broken
// primary drawing still fails as a whole. Never remove unknown envelope keys.
export function primaryDrawing(input:unknown){
  if(!input || typeof input!=="object" || !Object.hasOwn(input,"details"))return;
  const {details,...primary}=input as Record<string,unknown>;
  if(typeof primary.drawing==="string" && typeof details==="string" && details.trim())return primary;
}

// Permit a small rigid translation of a complete mechanism. Never clamp a
// reading, resize a part or infer the target of a motion. Paths, arbitrary
// expressions and compound motion require a different bounds proof.
export function fitDrawing(art:NonNullable<Model["art"]>,bindings:z.infer<typeof motionBinding>[]){
  const bounds=[{min:Infinity,max:-Infinity},{min:Infinity,max:-Infinity}];
  const include=(axis:number,a:number,b:number)=>{
    bounds[axis].min=Math.min(bounds[axis].min,a);
    bounds[axis].max=Math.max(bounds[axis].max,b);
  };
  if(bindings.some(b=>b.companions || !["fillUp","x","y"].includes(b.channel)))return;
  for(const [kind,id,x,y,w,h,,stroke] of art){
    if(typeof x!=="number" || typeof y!=="number" || typeof w!=="number")return;
    const binding=bindings.find(b=>b.id===id);
    for(const endpoint of binding?[binding.low,binding.high]:[0]){
      const left=binding?.channel==="x"?endpoint:x;
      const top=binding?.channel==="y"?endpoint:y;
      if(kind==="circle"){
        include(0,left-w,left+w);
        include(1,top-w,top+w);
      }else if(kind==="rect" && typeof h==="number"){
        if(binding?.channel==="fillUp" && endpoint>h)return;
        include(0,left,left+w);
        include(1,top,top+h);
      }else if(kind==="line" && typeof h==="number" && typeof stroke==="number"){
        include(0,Math.min(left,w)-stroke/2,Math.max(left,w)+stroke/2);
        include(1,Math.min(top,h)-stroke/2,Math.max(top,h)+stroke/2);
      }else return;
    }
  }
  const [dx,dy]=bounds.map(({min,max},i)=>{
    const limit=i?174:480;
    if(max-min>limit)return NaN;
    return min<0?-min:max>limit?limit-max:0;
  });
  if(!(Math.max(Math.abs(dx),Math.abs(dy))<=24) || (!dx && !dy))return;
  const moved=art.map(row=>{
    const copy=row.slice();
    for(const k of row[0]==="line"?[2,3,4,5]:[2,3])copy[k]=Number(row[k])+(k%2?dy:dx);
    return copy;
  });
  const shifted=bindings.map(b=>{
    const delta=b.channel==="x"?dx:b.channel==="y"?dy:0;
    return {...b,low:b.low+delta,high:b.high+delta};
  });
  return {art:moved,bindings:shifted};
}
