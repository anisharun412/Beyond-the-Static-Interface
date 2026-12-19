import {z} from "zod";
import type {Model,ModelRun} from "@ls/simulation";

// The model chooses a visual range. Only the local interpreter decides where
// each observed reading falls inside it, including at intermediate steps.
export const motionBinding=z.strictObject({
  id:z.string().regex(/^[a-zA-Z][\w-]{0,26}$/),
  signal:z.string().min(1).max(32),
  channel:z.enum(["x","y","radius","width","height","fillUp","x2","y2"]),
  low:z.number().min(0).max(480),
  high:z.number().min(0).max(480)
});

export function bindMotion(art:NonNullable<Model["art"]>,bindings:z.infer<typeof motionBinding>[],run:ModelRun){
  const output=art.map(row=>[...row]);
  const index:Record<string,Record<string,number>>={
    rect:{x:2,y:3,width:4,height:5,fillUp:5},
    circle:{x:2,y:3,radius:4},
    line:{x:2,y:3,x2:4,y2:5}
  };
  for(const binding of bindings){
    const {id,channel,signal,low,high}=binding;
    const row=output.find(shape=>shape[1]===id);
    const source=run.signals.find(s=>s.key===signal);
    const slot=row && index[String(row[0])]?.[channel];
    if(!row || !source || !slot || typeof row[slot]!=="number" || low===high)
      throw Error("Invalid motion target");
    const start=Math.min(...source.values),end=Math.max(...source.values);
    if(end===start)throw Error("Stationary signal");
    const value="("+low+"+("+high+"-"+low+")*(("+signal+")-("+start+"))/("+end+"-("+start+")))";
    if(channel==="fillUp"){
      const y=row[3],height=row[5];
      if(typeof y!=="number" || typeof height!=="number")throw Error("Use a fixed base");
      row[3]=(y+height)+"-"+value;
    }
    row[slot]=value;
  }
  return output;
}
