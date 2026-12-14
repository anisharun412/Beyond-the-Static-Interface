/** Logical time belongs to the compiler. A player samples it and may wait
 * for local speech at the boundary. Only recorded v1 cues carry seconds. */
type Cue = { caption:string; routes?:readonly unknown[]; seconds?:number };
export function compileCue(cue:Cue) {
  const count=cue.routes?.length??0;
  const duration=cue.seconds===undefined
    ? Math.max(4000,1500+Math.ceil([...cue.caption].length*1000/14),2000+count*1450)
    : cue.seconds*1000;
  const traces=Array.from({length:count},(_,i)=>({
    verb:"trace" as const,start:850+i*(duration-1150)/count,duration:(duration-1150)/count
  }));
  return {duration,traces};
}

export function sampleCue(plan:ReturnType<typeof compileCue>,progress:number,reduced:boolean) {
  const clamp=(v:number)=>Math.max(0,Math.min(1,v));
  const t=(reduced?1:clamp(progress))*plan.duration;
  const pulse=plan.traces.reduce((sum,trace)=>sum+clamp((t-trace.start)/trace.duration),0);
  return {move:clamp(t/850),camera:clamp(t/1700),art:clamp(t/1600),pulse};
}

export function workflowDwell(step:string) {
  return Math.min(6000,Math.max(1800,800+Math.ceil([...step].length*1000/16)));
}
