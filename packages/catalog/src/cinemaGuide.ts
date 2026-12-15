import {z} from "zod";
import {cinemaProps,resolveCinema} from "./cinema.ts";
import {verifyPortal} from "./portal.ts";

// Keep provider guidance outside the recorded cinema module's digest.
// Never interpolate model values or raw parser messages into repair advice.
export function cinemaParameters(){
  const {$schema,...parameters}=z.toJSONSchema(cinemaProps);
  return parameters;
}

export function cinemaIssue(value:unknown):string|undefined{
  const parsed=cinemaProps.safeParse(value);
  if(!parsed.success){
    const issue=parsed.error.issues[0];
    const path=issue.path.map(p=>typeof p==="number"?"["+p+"]":"."+String(p)).join("");
    const field=issue.path.at(-1);
    const hint=issue.code==="unrecognized_keys"?"Remove undeclared fields.":
      field==="fill" || field==="stroke" || field==="background"?"Use literal #RGB or #RRGGBB. Omit fill for outlines.":
      issue.code==="too_big"?"Shorten this field or reduce its count or value.":
      "Check required fields, type, enum and numeric bounds.";
    return "Invalid cinema"+path+" ("+issue.code+"). "+hint;
  }
  if(resolveCinema(parsed.data))return;
  const {actors,scenery,cues}=parsed.data;
  const drawings:[string,typeof scenery][]=[["scenery",scenery]];
  actors.forEach((a,i)=>drawings.push(["actors["+i+"].layers",a.layers]));
  cues.forEach((c,i)=>{
    c.routes?.forEach((r,j)=>drawings.push(["cues["+i+"].routes["+j+"].cargo",r.cargo]));
    c.changes?.forEach((m,j)=>drawings.push(["cues["+i+"].changes["+j+"].layers",m.layers]));
  });
  for(const [name,layers] of drawings){
    const bad=layers?.findIndex(layer=>!verifyPortal({layers:[layer]}) || (layer.path!==undefined &&
      !resolveCinema({title:"Check",background:"#fff",actors:[{id:"a",label:"A",layers:[layer]}],cues:[{caption:"Check"}]})));
    if(bad!==undefined && bad>=0)return "Fix "+name+"["+bad+"]. Use one circle or an absolute M L H V C S Q T Z path with coordinates 0..100. Include hex fill or stroke.";
  }
  return "Check cinema IDs and rows. Every actor must appear, once per visible shot. Track requires routes between distinct visible actors. Push needs a visible focus. Changes target visible actors. Keep under 24 KiB.";
}
