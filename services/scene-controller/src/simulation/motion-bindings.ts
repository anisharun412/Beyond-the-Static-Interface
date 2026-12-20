import {z} from "zod";
import type {Model,ModelRun} from "@ls/simulation";

// The model chooses a visual range. Only the local interpreter decides where
// each observed reading falls inside it, including at intermediate steps.
export const motionBinding=z.strictObject({
  id:z.string().regex(/^[a-zA-Z][\w-]{0,26}$/),
  signal:z.string().min(1).max(32),
  channel:z.enum(["x","y","radius","width","height","fillUp","x2","y2"]),
  companions:z.array(z.string().regex(/^[a-zA-Z][\w-]{0,26}$/)).min(1).max(10).optional(),
  low:z.number().min(0).max(480),
  high:z.number().min(0).max(480)
});

export function volumeUnit(unit?:string){
  if(!unit)return;
  if(/^(?:l|liters?|litres?)$/i.test(unit))return "L";
  if(/^(?:ml|milliliters?|millilitres?)$/i.test(unit))return "mL";
  if(/^m(?:³|\^?3)$/.test(unit))return "m3";
}

// A high reading in a smaller range must not appear fuller than a larger
// quantity beside it. Compare like units only, preserving case (MB vs Mb).
export function sharedScale(run:ModelRun,signal:ModelRun["signals"][number]){
  if(!signal.unit || signal.min!==0)return signal.max;
  return Math.max(...run.signals.filter(s=>s.unit===signal.unit && s.min===0).map(s=>s.max));
}

export function bindMotion(art:NonNullable<Model["art"]>,bindings:z.infer<typeof motionBinding>[],run:ModelRun,assembly=false){
  const output=art.map(row=>[...row]);
  // Independently normalizing two tanks would make the smaller reading
  // appear empty. Share zero and a common upper scale within each unit.
  const maxima=new Map<string,number>();
  const heights=new Map<string,number>();
  // Energy readings have a physical zero. Preserve each container's height
  // and use one scale for remaining and cumulative delivery in like units.
  const energy=new Map<string,number>();
  for(const s of run.signals)if(s.unit && /^(?:[mkMGT]?Wh|[mkMGT]?J)$/.test(s.unit) && s.values.every(v=>v>=0))
    energy.set(s.unit,Math.max(energy.get(s.unit)??0,s.max));
  for(const b of bindings){
    const source=run.signals.find(s=>s.key===b.signal);
    const unit=volumeUnit(source?.unit);
    if(b.channel==="fillUp" && unit && source){
      if(source.values.some(v=>v<0) || b.high<=b.low)throw Error("Invalid volume scale");
      maxima.set(unit,Math.max(maxima.get(unit)??0,source.max));
      heights.set(unit,Math.min(heights.get(unit)??Infinity,b.high));
    }
  }
  const index:Record<string,Record<string,number>>={
    rect:{x:2,y:3,width:4,height:5,fillUp:5},
    circle:{x:2,y:3,radius:4},
    line:{x:2,y:3,x2:4,y2:5}
  };
  for(const binding of bindings){
    const {id,channel,signal,low,high,companions}=binding;
    const row=output.find(shape=>shape[1]===id);
    const source=run.signals.find(s=>s.key===signal);
    const slot=row && index[String(row[0])]?.[channel];
    if(!row || !source || !slot || typeof row[slot]!=="number" || low===high)
      throw Error("Invalid motion target");
    const start=Math.min(...source.values),end=Math.max(...source.values);
    if(end===start)throw Error("Stationary signal");
    const unit=volumeUnit(source.unit);
    const limit=channel==="fillUp" && unit?maxima.get(unit):undefined;
    const capacity=channel==="fillUp" && source.values.every(v=>v>=0)?
      (source.unit?energy.get(source.unit):undefined)??(assembly && !unit?sharedScale(run,source):undefined):undefined;
    if(capacity && (high<=low || high<=0))throw Error("Invalid energy scale");
    // A subpixel hairline preserves the shape ID at exactly zero.
    const value=capacity?"max(0.01,"+high+"*("+signal+"/"+capacity+"))":
      limit?"max(0.01,"+heights.get(unit!)+"*("+signal+"/"+limit+"))":
      "("+low+"+("+high+"-"+low+")*((("+signal+")-("+start+"))/("+end+"-("+start+"))))";
    if(companions){
      if(channel!=="x" && channel!=="y")throw Error("Only translations can move companions");
      const origin=row[slot];
      for(const key of companions){
        const part=output.find(shape=>shape[1]===key);
        if(!part || part===row || !["line","rect","circle"].includes(String(part[0])))
          throw Error("Invalid companion");
        for(const field of part[0]==="line"?[slot,slot+2]:[slot]){
          const position=part[field];
          if(typeof position!=="number")throw Error("Conflicting companion motion");
          part[field]=value+"+("+(position-origin)+")";
        }
      }
    }
    if(channel==="fillUp"){
      const y=row[3],height=row[5];
      if(typeof y!=="number" || typeof height!=="number")throw Error("Use a fixed base");
      const x=row[2],width=row[4];
      let bottom=y+height;
      // A level may be authored with its base in the y field. If the
      // rectangle strays outside a unique concentric track, anchor it to
      // that track's bottom. Never guess among multiple enclosing shapes.
      if(typeof x==="number" && typeof width==="number"){
        const tracks=art.filter(([kind,key,left,top,w,h])=>
          kind==="rect" && key!==id && typeof left==="number" && typeof top==="number" &&
          typeof w==="number" && typeof h==="number" && w>width && w<=width*4 &&
          Math.abs(left+w/2-x-width/2)<1 && y>=top && y<=top+h &&
          !bindings.some(b=>b.id===key || b.companions?.includes(String(key))));
        if(tracks.length===1){
          const top=Number(tracks[0][3]),h=Number(tracks[0][5]);
          if(Math.max(low,high)>h)throw Error("Fill exceeds track");
          if(bottom>top+h || bottom-Math.max(low,high)<top)bottom=top+h;
        }
      }
      if(bottom>174 || bottom<Math.max(low,high))throw Error("Fill enters the readout or leaves the canvas");
      row[3]=bottom+"-"+value;
    }
    row[slot]=value;
  }
  return output;
}
