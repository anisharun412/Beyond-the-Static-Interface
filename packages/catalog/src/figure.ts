import {z} from "zod";

// A component declares its own local drawing and named property slots.
// The host supplies all paint, hit targets, detail levels and animation timing.
const id=z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,23}$/);
const line=(limit:number)=>z.string().min(1).max(limit).regex(/^[^\r\n]+$/).regex(/\S/);
const part=z.strictObject({id,label:line(48),path:z.string().min(1).max(768)});
export const figureProps=z.strictObject({
  title:line(80),designHash:z.string().regex(/^[0-9a-f]{64}$/),
  design:z.strictObject({version:z.literal(1),parts:z.array(part).min(2).max(12)}),
  values:z.array(z.strictObject({id,detail:line(220)})).min(2).max(12)
});
export type Figure=z.infer<typeof figureProps>;

// Absolute commands only. Keeping every control point inside the viewBox
// bounds each Bézier curve by its convex hull. No markup, arc flags or URLs.
const arity:Record<string,number>={M:2,L:2,H:1,V:1,Q:4,C:6,Z:0};
export function validFigurePath(d:string){
  if(!/^\s*M/.test(d) || /,\s*(?:,|[A-Z]|$)|[A-Z]\s*,/.test(d))return false;
  const tokens=d.match(/[A-Z]|(?:\d+(?:\.\d*)?|\.\d+)|[^\s,]/g)??[];
  let drew=false,open=false;
  for(let i=0;i<tokens.length;){
    let cmd=tokens[i++];
    if(!Object.hasOwn(arity,cmd) || (!open && cmd!=="M"))return false;
    if(cmd==="Z"){open=false;continue;}
    do{
      for(let j=0;j<arity[cmd];j++){
        const value=Number(tokens[i++]);
        if(!Number.isFinite(value) || value<0 || value>100)return false;
      }
      open=true;
      if(cmd!=="M")drew=true;
      else cmd="L";
    }while(i<tokens.length && !/^[A-Z]$/.test(tokens[i]));
  }
  return drew;
}

export function resolveFigure(input:unknown):Figure|undefined {
  const parsed=figureProps.safeParse(input);
  if(!parsed.success)return;
  const {design,values}=parsed.data;
  const ids=new Set(design.parts.map(p=>p.id));
  if(ids.size!==design.parts.length || values.length!==ids.size ||
     design.parts.some((p,i)=>p.id!==values[i].id || !validFigurePath(p.path)) ||
     JSON.stringify(parsed.data).length>12288)return;
  return parsed.data;
}

export function figureRegions(figure:Figure,band:"focus"|"field"){
  const heading={id:"title",role:"heading",text:figure.title};
  if(band==="field")return [heading];
  return [heading,...figure.design.parts.map((part,i)=>({
    id:"part-"+part.id,role:"button",text:part.label+"\n"+figure.values[i].detail
  }))];
}
