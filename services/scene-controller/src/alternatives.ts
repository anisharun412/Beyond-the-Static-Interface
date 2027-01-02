import {z} from "zod";
import {performanceProps,resolvePerformance,type Studio} from "@ls/catalog";
import {compileRoutes} from "./route-plan.ts";
import {compileGraph} from "./simulation/storyboard.ts";
import {StoryError} from "./simulation/story-critique.ts";

const {actors,cues}=performanceProps.shape;
const path=z.array(cues.element.shape.routes.unwrap().element.pick({from:true,to:true})).min(1).max(6);
const pair=z.strictObject({
  title:z.string().trim().min(1).max(42).regex(/^[^\r\n]+$/),
  actors:z.array(actors.element.pick({id:true,label:true})).min(3).max(8),
  reference:path,alternative:path
});
const {$schema:_,...parameters}=z.toJSONSchema(pair,{target:"draft-7"});
export const alternativeTool={type:"function",function:{name:"direct_mechanism",parameters,
  description:"Compare two simulated paths through a shared cast, one handoff per cue."}};
export const alternativeGuide="Call direct_mechanism once. Model the two supplied paths as simulations only. "+
  "Declare one shared cast, including destinations unique to either path. Use short labels. "+
  "Reference and alternative must start together, use the same ids and have equal numbers of handoffs. "+
  "Within each path the next from equals the previous to. Follow the requested order. Do not invent execution evidence.";

export function routeAlternatives(input:unknown,count?:number,actorCount?:number){
  const {title,actors,reference,alternative}=pair.parse(input);
  if(reference.length!==alternative.length || reference[0].from!==alternative[0].from)
    throw new StoryError("Use the same source and equal cue counts on both paths.");
  if(reference.every((r,i)=>r.to===alternative[i].to))
    throw new StoryError("Show a different destination at the requested decision.");
  const used=new Set<string>();
  const scenes=[reference,alternative].map((steps,i)=>{
    const prefix=i?"B · What if":"A · Simulated";
    for(const [j,step] of steps.entries()){
      if(j && steps[j-1].to!==step.from)
        throw new StoryError(prefix+" cue "+(j+1)+" must continue from the preceding destination.");
      used.add(step.from);
      used.add(step.to);
    }
    const scene=compileRoutes({title:prefix+" · "+title,actors,cues:steps},count,actorCount);
    const result={...scene,structure:"comparison" as const};
    if(!resolvePerformance(result))throw new StoryError("Simplify the comparison.");
    return result;
  });
  if(used.size!==actors.length)throw new StoryError("Remove actors unused by both paths.");
  return scenes;
}

// A single provider proposal supplies all geometry and motion. Flip only the
// high end in the second graph, then compile both through normal admission.
export function wiringAlternatives(film:Studio){
  const graph=film.semantic;
  if(!graph?.wiring)throw new StoryError("Use one linear slider with explicit wiring.");
  return [false,true].map(flip=>{
    const copy=structuredClone(graph);
    const wire=copy.wiring!;
    if(flip)wire.highEnd=wire.highEnd==="left"?"right":"left";
    copy.plan.title=(flip?"B · Alternative · ":"A · Reference · ")+Array.from(graph.plan.title).slice(0,26).join("");
    return compileGraph(copy);
  });
}

export function comparisonSummary(a:string[],b:string[]){
  if(a.length!==b.length)throw new StoryError("Match the cue counts.");
  return a.map((line,i)=>line===b[i]?line:"A · "+line+"\nB · "+b[i]).join("\n\n");
}
