/** Logical time belongs to the compiler. A player samples it and may wait
 * for local speech at the boundary. Only recorded v1 cues carry seconds. */
import {scheduleRoutes} from "./dependencies.ts";
type Cue = { caption:string; camera?:string; structure?:string; routes?:readonly {from:string;to:string;group?:number}[]; seconds?:number };
export function compileCue(cue:Cue) {
  const groups=scheduleRoutes(cue.routes??[],cue.structure??(cue.camera?"network":undefined));
  const count=Math.max(-1,...groups)+1;
  const duration=cue.seconds===undefined
    ? Math.max(4000,1500+Math.ceil([...cue.caption].length*1000/14),2000+count*1450)
    : cue.seconds*1000;
  const traces=groups.map(i=>({
    verb:"trace" as const,start:850+i*(duration-1150)/count,duration:(duration-1150)/count
  }));
  return {duration,traces};
}

export function sampleCue(plan:ReturnType<typeof compileCue>,progress:number,reduced:boolean) {
  const clamp=(v:number)=>Math.max(0,Math.min(1,v));
  const t=(reduced?1:clamp(progress))*plan.duration;
  const transfers=plan.traces.map(trace=>clamp((t-trace.start)/trace.duration));
  const pulse=transfers.reduce((sum,p)=>sum+p,0);
  const level=clamp((t-400)/(plan.duration-700));
  const motion={level,angle:level*360,wave:Math.sin(level*Math.PI*3)**2};
  return {motion,move:clamp(t/850),camera:clamp(t/1700),art:clamp(t/1600),pulse,transfers};
}

export function workflowDwell(step:string) {
  return Math.min(6000,Math.max(1800,800+Math.ceil([...step].length*1000/16)));
}
