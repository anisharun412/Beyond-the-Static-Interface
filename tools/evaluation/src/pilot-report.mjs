import {z} from "zod";
import {conditions,duration,protocol,schedule,score,stimulus,tasks} from "./interruption.ts";

const ms=z.int().nonnegative();
const answer=z.strictObject({id:z.string().regex(/^p[0-5]$/),ms});
const schema=z.strictObject({protocol:z.literal(protocol),slot:z.int().min(0).max(35),reduced:z.boolean(),
  trials:z.array(z.strictObject({task:z.int(),mode:z.enum(conditions),prediction:answer,tracking:answer,recall:answer,
    interruptionMs:ms,firstMotionMs:ms.nullable(),exposureMs:ms,hidden:z.boolean(),ease:z.int().min(1).max(5),delayMs:ms})).length(tasks.length)});

export function validateRecord(input){
  const record=schema.parse(input);
  schedule(record.slot).forEach(({mode,task},i)=>{
    const row=record.trials[i];
    const {options,recall}=stimulus(task);
    if(row.task!==task || row.mode!==mode || !options.some(o=>o.id===row.prediction.id) ||
        !recall.some(o=>o.id===row.recall.id) || row.exposureMs<duration-50 ||
        (row.firstMotionMs!==null)!==(mode==="motion" && !record.reduced) ||
        (row.firstMotionMs!==null && row.firstMotionMs>row.exposureMs))
      throw Error("Invalid assignment, answer or timing in trial "+(i+1));
  });
  return record;
}
const mean=xs=>xs.length?xs.reduce((n,x)=>n+x,0)/xs.length:null;
function median(xs){
  const sorted=xs.filter(x=>x!==null).sort((a,b)=>a-b);
  return sorted.length?mean(sorted.slice(Math.floor((sorted.length-1)/2),Math.floor(sorted.length/2)+1)):null;
}
const outcomes=["prediction","tracking","recall"];
function describe(rows){
  return {trials:rows.length,flagged:rows.filter(r=>r.hidden).length,
    correct:Object.fromEntries(outcomes.map(k=>[k,rows.filter(r=>score(r)[k]).length])),
    accuracy:Object.fromEntries(outcomes.map(k=>[k,mean(rows.map(r=>Number(score(r)[k])))])),
    medianResponseMs:Object.fromEntries(outcomes.map(k=>[k,median(rows.map(r=>r[k].ms))])),
    medianEase:median(rows.map(r=>r.ease)),medianRecallDelayMs:median(rows.map(r=>r.delayMs)),
    medianInterruptionMs:median(rows.map(r=>r.interruptionMs)),medianFirstMotionMs:median(rows.map(r=>r.firstMotionMs)),
    medianExposureMs:median(rows.map(r=>r.exposureMs))};
}
export function report(inputs){
  if(!inputs.length)throw Error("Supply at least one completed pilot JSON export.");
  const records=inputs.map(validateRecord);
  if(new Set(records.map(r=>JSON.stringify(r))).size!==records.length)throw Error("Duplicate pilot export.");
  function group(samples){
    const rows=samples.flatMap(r=>r.trials);
    const arms=Object.fromEntries(conditions.map(m=>[m,describe(rows.filter(r=>r.mode===m))]));
    const differences={};
    for(const [a,b] of [["motion","instant"],["instant","replace"],["motion","replace"]]){
      differences[a+"Minus"+b[0].toUpperCase()+b.slice(1)]=Object.fromEntries(outcomes.map(k=>[k,mean(samples.map(rec=>{
        const rate=mode=>mean(rec.trials.filter(t=>t.mode===mode).map(t=>Number(score(t)[k])));
        return rate(a)-rate(b);
      }))]));
    }
    const paired=samples.map(r=>{
      const count=mode=>r.trials.filter(t=>t.mode===mode && score(t).prediction).length;
      return count("motion")-count("instant");
    });
    const predictionDirection={higher:paired.filter(x=>x>0).length,same:paired.filter(x=>x===0).length,
      lower:paired.filter(x=>x<0).length};
    return {sessions:samples.length,arms,meanWithinSessionAccuracyDifference:differences,predictionDirection};
  }
  return {protocol,sessions:records.length,allocations:Array.from({length:36},(_,i)=>records.filter(r=>r.slot===i).length),
    standard:group(records.filter(r=>!r.reduced)),reduced:group(records.filter(r=>r.reduced)),
    standardWithoutExtraPauses:group(records.filter(r=>!r.reduced && r.trials.every(t=>!t.hidden)))};
}

