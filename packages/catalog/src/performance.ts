import { z } from "zod";
import type { Stage } from "./index.ts";
import { stageRegions, verifyStage } from "./stage.ts";

const id=z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,23}$/);
const line=(n:number)=>z.string().min(1).max(n).regex(/^[^\r\n]+$/).regex(/\S/);
const part=z.enum(["core","ring","blades","rays","wave","stack","vessel","filament","plate","signal","orbit"]);
const actor=z.strictObject({id,label:line(48),glyph:line(8).optional(),
  parts:z.array(part).min(1).max(4).optional()});
const state=z.strictObject({id,value:line(32),activity:z.enum(["active","idle","blocked","rising","falling"]).optional()});
const route=z.strictObject({from:id,to:id,label:line(32).optional(),
  group:z.number().int().min(1).max(12).optional()});
export const performanceProps=z.strictObject({
  title:line(80),structure:z.enum(["cycle","process","network","hierarchy","comparison"]),
  actors:z.array(actor).min(1).max(24),
  cues:z.array(z.strictObject({
    caption:line(240),visible:z.array(id).min(1).max(24),focus:id.optional(),
    routes:z.array(route).max(12).optional(),states:z.array(state).max(24).optional()
  })).min(1).max(24)
});
export type Performance=z.infer<typeof performanceProps>;
export type PerformanceCue=Performance["cues"][number];

// Compile into an addressable display tree. The persisted program stays semantic.
// A group is a causal step, never a time or a position.
export function resolvePerformance(input:unknown):Stage|undefined {
  const result=performanceProps.safeParse(input);
  if(!result.success)return;
  const {title,actors,cues,structure}=result.data;
  if(actors.some(a=>a.parts && new Set(a.parts).size!==a.parts.length))return;
  for(const cue of cues){
    const states=cue.states??[],routes=cue.routes??[];
    if(states.some(s=>!cue.visible.includes(s.id)) || new Set(states.map(s=>s.id)).size!==states.length)return;
    if(routes.some(r=>r.group!==undefined) && routes.some(r=>r.group===undefined))return;
    if(new Set(routes.map(r=>JSON.stringify([r.from,r.to,r.group]))).size!==routes.length)return;
  }
  const stage:Stage={title,structure,actors,cues:cues.map(({visible,...cue})=>{
    const rows:string[][]=[];
    for(let i=0;i<visible.length;i+=12)rows.push(visible.slice(i,i+12));
    return {...cue,structure,rows};
  })};
  return verifyStage(stage)?stage:undefined;
}

export function performanceRegions(stage:Stage){
  const values=new Map<string,string>();
  stage.cues.forEach((cue,i)=>cue.states?.forEach(s=>values.set("cue-"+i+"-"+s.id,s.value)));
  return stageRegions(stage).map(r=>values.has(r.id)?{...r,text:r.text+" · "+values.get(r.id)}:r);
}
