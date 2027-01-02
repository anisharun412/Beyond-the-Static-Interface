import {z} from "zod";
import {performanceProps,resolvePerformance} from "@ls/catalog";
import {StoryError} from "./simulation/story-critique.ts";

const {title,actors,cues}=performanceProps.shape;
const route=cues.element.shape.routes.unwrap().element.omit({group:true});
const plan=z.strictObject({title,actors:z.array(actors.element.pick({id:true,label:true})).min(2).max(12),
  cues:z.array(route).min(1).max(12)});
const {$schema:_,...parameters}=z.toJSONSchema(plan,{target:"draft-7"});
export const networkTool={type:"function",function:{name:"direct_mechanism",parameters,
  description:"Show persistent actors with one directed transfer per cue."}};
export const networkGuide="Call direct_mechanism once. Give each participant a unique stable id and label. "+
  "Use one cue per requested arrow, in order. Reuse the same ids at each handoff. "+
  "Use label for a short payload noun only, leaving it out if unknown. All actors stay visible.";

export function routeCaption(labels:Map<string,string>,r:z.infer<typeof route>){
  return labels.get(r.from)+" → "+labels.get(r.to)+(r.label?" · "+r.label:"");
}

export function compileRoutes(input:unknown,count?:number,actorCount?:number){
  const {title,actors,cues}=plan.parse(input);
  const labels=new Map(actors.map(a=>[a.id,a.label]));
  if(labels.size!==actors.length || new Set(actors.map(a=>a.label.trim().toLowerCase())).size!==actors.length)
    throw new StoryError("Give each actor a unique id and distinct label.");
  if(actorCount!==undefined && actors.length!==actorCount)
    throw new StoryError("Use exactly "+actorCount+" persistent actors.");
  if(count!==undefined && cues.length!==count)throw new StoryError("Use exactly "+count+" transfer cues.");
  const visible=[...labels.keys()];
  const scene={title,structure:"network" as const,actors,cues:cues.map((r,i)=>{
    if(!labels.has(r.from) || !labels.has(r.to) || r.from===r.to)
      throw new StoryError("Cue "+(i+1)+" needs two distinct declared actor ids. Preserve other cues.");
    return {caption:routeCaption(labels,r),visible,focus:r.to,routes:[r]};
  })};
  if(!resolvePerformance(scene))throw new StoryError("Reduce the network to fit a single performance.");
  return scene;
}
