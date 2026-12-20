import {z} from "zod";

// The provider authors geometry and the order of layers. Keys and shape
// IDs occupy distinct fields, and no model string is executed as code.
const coord=z.number().min(0).max(480);
const key=z.string().regex(/^[a-zA-Z]\w{0,19}$/);
const name=z.string().regex(/^[a-zA-Z][\w-]{0,14}$/);
const paint=z.string().regex(/^#(?:[\da-fA-F]{3}|[\da-fA-F]{6})$/);
const part=z.strictObject({
  kind:z.enum(["rect","disc","line","path","level","column","thermometer","pulse","travel","vector"]),
  color:paint,
  box:z.array(coord).length(4).optional(),
  path:z.string().min(1).max(300).regex(/^[MLCQZ\d.,\s]+$/).optional(),
  size:z.number().min(0).max(60).optional(),
  signal:key.optional()
});
const layer=z.strictObject({
  id:name,
  parts:z.array(part).min(1).max(20),
  signal:key.optional(),
  dx:z.number().min(-480).max(480).optional(),
  dy:z.number().min(-174).max(174).optional()
});
export const layers=z.array(layer).min(1).max(12);
export const direction=z.strictObject({
  shots:z.array(z.string().regex(/^(wide|[a-zA-Z][\w-]{0,14})$/)).max(8).optional(),
  readouts:z.array(z.strictObject({signal:key,x:coord,y:z.number().min(0).max(240)})).max(6).optional()
});

export function layerSchema(keys:string[]){
  const signal=z.enum(keys).optional();
  return z.array(layer.extend({signal,parts:z.array(part.extend({signal})).min(1).max(20)})).min(1).max(12);
}

// Canonicalize validated fields only. No raw punctuation can introduce
// another declaration. A missing axis is a zero displacement.
export function layerCommands(input:unknown){
  const groups=layers.parse(input);
  const names=new Set<string>();
  const rows:string[]=[];
  let count=0;
  for(const {id,parts,signal,dx=0,dy=0} of groups){
    if(names.has(id) || id==="wide")throw Error("Duplicate or reserved layer");
    names.add(id);
    if(!!signal!==!!(dx||dy))throw Error("Incomplete layer motion");
    if(signal)rows.push(["shift",signal,dx,dy].join(" "));
    for(const [index,p] of parts.entries()){
      if(++count>32)throw Error("Too many shapes");
      const tag=id+"_"+index;
      const {kind,color,box,path,size}=p;
      if(kind==="path"){
        if(!path || box || p.signal || signal)throw Error("Invalid path fields");
        rows.push(["path",tag,color,size??0,path].join(" "));
        continue;
      }
      if(!box || path)throw Error("Expected a box");
      const [x,y,w,h]=box;
      if(kind==="line" || kind==="rect"){
        if(p.signal)throw Error("Bind a moving layer");
        rows.push([kind,tag,x,y,w,h,color,size??(kind==="line"?2:0)].join(" "));
      }else if(kind==="disc"){
        if(p.signal || size!==undefined)throw Error("Invalid disc fields");
        rows.push(["circle",tag,x+w/2,y+h/2,Math.min(w,h)/2,color].join(" "));
      }else{
        if(!p.signal || signal)throw Error("Invalid signal binding");
        if(kind==="travel" || kind==="vector"){
          rows.push([kind,tag,x,y,w,h,size??5,color,p.signal].join(" "));
        }else if(kind==="pulse"){
          const radius=Math.min(w,h)/2;
          rows.push([kind,tag,x+w/2,y+h/2,size??radius*.2,radius,color,p.signal].join(" "));
        }else{
          if(size!==undefined)throw Error("Invalid fill fields");
          rows.push([kind,tag,kind==="thermometer"?x+w/2:x,y,w,h,color,p.signal].join(" "));
        }
      }
    }
    if(signal)rows.push("end");
  }
  return rows.join(";");
}
