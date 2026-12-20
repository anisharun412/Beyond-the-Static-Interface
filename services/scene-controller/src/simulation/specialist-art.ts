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
export function visualParameters(keys:string[]){
  const scoped=shape.extend({motion:motion.extend({signal:z.enum(keys)}).optional()});
  const {$schema:_,...parameters}=z.toJSONSchema(z.strictObject({
    parts:z.array(scoped).min(1).max(32)
  }),{target:"draft-7"});
  return parameters;
}

const legacy=z.strictObject({art:z.array(z.array(z.union([z.string(),z.number()]))),
  bindings:z.array(motionBinding).optional()});

export function compileParts(input:unknown){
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
