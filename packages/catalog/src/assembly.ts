import {z} from "zod";
import {figureProps,resolveFigure,type Figure as FlatFigure} from "./figure.ts";

const part=figureProps.shape.design.shape.parts.element;
export const motions=["spin","reverse","swing","pulse","lift","press","glow","flow"] as const;
const member=part.extend({
  parent:part.shape.id.optional(),after:part.shape.id.optional(),motion:z.enum(motions).optional()
});
export const assemblyProps=figureProps.extend({
  design:z.strictObject({version:z.literal(2),parts:z.array(member).min(2).max(12)})
});
export type Member=z.infer<typeof member>;
export type Assembly=z.infer<typeof assemblyProps>;
export type Figure=FlatFigure|Assembly;

// Parentage governs transforms. "after" governs timing. Both must name
// earlier parts so neither graph can cycle. Paint siblings in author order.
export function partTree<T extends Pick<Member,"id"|"parent">>(parts:T[]){
  const seen=new Map<string,number>();
  for(const part of parts){
    if(!part || typeof part.id!=="string" || !part.id)throw Error("Part 1 and all following parts require IDs.");
    const depth=part.parent===undefined?0:(seen.get(part.parent)??Infinity)+1;
    if(depth>3 || seen.has(part.id))throw Error("Declare unique parents before their children, up to four levels.");
    seen.set(part.id,depth);
  }
  function children(parent?:string):{part:T;children:ReturnType<typeof children>}[]{
    return parts.filter(p=>p.parent===parent).map(part=>({part,children:children(part.id)}));
  }
  return children();
}

export function resolveAssembly(input:unknown){
  const parsed=assemblyProps.safeParse(input);
  if(!parsed.success)return;
  const {design,values}=parsed.data;
  const seen=new Set<string>();
  for(const part of design.parts){
    if(part.after!==undefined && !seen.has(part.after))return;
    seen.add(part.id);
  }
  try{partTree(design.parts);}catch{return;}
  const flat=design.parts.map(({id,label,path})=>({id,label,path}));
  if(!resolveFigure({...parsed.data,design:{version:1,parts:flat},values}))return;
  return parsed.data;
}

export function assemblyRegions(figure:Figure,band:"focus"|"field"){
  const heading={id:"title",role:"heading",text:figure.title};
  if(band==="field")return [heading];
  const names=new Map<string,string>();
  return [heading,...figure.design.parts.map((p:Member,i)=>{
    const label=p.parent?names.get(p.parent)+" › "+p.label:p.label;
    names.set(p.id,label);
    return {id:"part-"+p.id,role:"button",text:label+"\n"+figure.values[i].detail};
  })];
}
