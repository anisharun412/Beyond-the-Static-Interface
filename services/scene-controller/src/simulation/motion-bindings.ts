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

export function bindMotion(art:NonNullable<Model["art"]>,bindings:z.infer<typeof motionBinding>[],run:ModelRun){
  const output=art.map(row=>[...row]);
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
    const value="("+low+"+("+high+"-"+low+")*((("+signal+")-("+start+"))/("+end+"-("+start+"))))";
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
