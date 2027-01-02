import {duration,protocol,schedule,stimulus} from "./interruption.ts";
import {report} from "./pilot-report.mjs";

// Only aggregate results leave this function. Never write example sessions
// to disk or combine them with imported files.
export function demonstration(){
  const records=Array.from({length:7},(_,slot)=>{
    const reduced=slot===6;
    const uses={replace:0,instant:0,motion:0};
    const trials=schedule(slot).map(({task,mode},i)=>{
      const {alternative,reference}=stimulus(task).pair;
      const j=slot*2+uses[mode]++;
      const correct=reduced?i%2===0:j<({replace:6,instant:8,motion:10})[mode];
      const pick=(id,ms)=>({id,ms:ms+91*i+slot});
      return {task,mode,hidden:slot===1 && i===0,ease:2+(i+slot)%4,
        prediction:pick((correct?alternative:reference)[2].to,2450),
        tracking:pick((i+slot)%3?alternative[0].to:"p0",1750),
        recall:pick(((i+slot)%4?alternative:reference)[1].to,1550),
        delayMs:90000-8000*i,interruptionMs:3900+150*i,
        firstMotionMs:mode==="motion" && !reduced?860+i:null,exposureMs:duration+12};
    });
    return {protocol,slot,reduced,trials};
  });
  return report(records);
}
