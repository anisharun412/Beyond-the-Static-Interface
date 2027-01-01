import type {Mark} from "@ls/catalog";
import type {ModelRun} from "@ls/simulation";

// Only canonical (expanded) director layers enter this check. The controller
// obtains the values from the executed program, never from an art proposal.
type Layer={id:string;signal?:string;dx?:number;dy?:number;
  parts:{kind:string;signal?:string;color:string;box?:number[];size?:number}[]};
export type Evidence={layers:Layer[];frames:ModelRun["frames"];signals?:ModelRun["signals"];
  plan?:{relation:"inside"|"touching"|"beside"|"separate";profile:"long"|"compact"|"free"}};
type Paint={marks:Mark[];visible:number[]};

function channels(color:string){
  const hex=color.length===4?color.slice(1).replace(/./g,c=>c+c):color.slice(1);
  return [0,2,4].map(i=>parseInt(hex.slice(i,i+2),16));
}
function position(m:Mark){
  if(m[0]==="path")return m[2].match(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g)!.slice(0,2).map(Number);
  return [m[2],m[3]];
}
function ink(m:Mark){
  return channels(m[0]==="path"?m[3]:m[0]==="circle" || m[0]==="text"?m[5]:m[6]);
}

// Inspect every transition, including reversals, holds and the final cue.
// Use world-space marks for meaning and painted coverage for visibility.
// Several subparts can convey the same quantity. A visible sibling can
// stand in for a hidden one, but a different signal cannot.
export function sequenceIssue(samples:Paint[],evidence:Evidence){
  const {layers,frames}=evidence;
  if(frames.length!==samples.length)return "sequence";
  const byId=samples.map(s=>new Map(s.marks.map((m,j)=>[m[1],{m,area:s.visible[j]}])));
  const expected=new Map<string,number[]>(),seen=new Map<string,number[]>();
  for(const layer of layers)for(const [index,part] of layer.parts.entries()){
    const id="art-"+layer.id+"_"+index;
    const marks=byId.map(f=>f.get(id));
    const driver=part.signal??layer.signal;
    const moving=!!(layer.dx || layer.dy);
    const channelsToCheck=new Set([driver,moving?layer.signal:undefined]);
    for(const key of channelsToCheck){
      if(!key)continue;
      const values=frames.map(frame=>Number(frame[key]));
      if(!values.every(Number.isFinite))return "sequence";
      // The compiler normalizes against every executed tick, including
      // extrema between displayed cues.
      const scale=evidence.signals?.find(s=>s.key===key)?.values??values;
      const range=Math.max(...scale)-Math.min(...scale);
      if(!range)continue;
      const need=expected.get(key)??values.map(()=>0),support=seen.get(key)??values.map(()=>0);
      expected.set(key,need);seen.set(key,support);
      for(let i=1;i<values.length;i++){
        const before=marks[i-1],after=marks[i];
        if(!before || !after || before.m[0]!==after.m[0])return "sequence";
        const delta=(values[i]-values[i-1])/range;
        let magnitude=0;
        if(moving && key===layer.signal){
          const a=position(before.m),b=position(after.m);
          for(const [j,travel] of [layer.dx??0,layer.dy??0].entries()){
            if(Math.abs(b[j]-a[j]-delta*travel)>.1)return "sequence";
            magnitude=Math.max(magnitude,Math.abs(delta*travel)*4);
          }
        }else if(part.kind==="pulse"){
          if(before.m[0]!=="circle" || after.m[0]!=="circle")return "sequence";
          const change=after.m[4]-before.m[4];
          if(change*delta<-.01 || !delta && Math.abs(change)>.01)return "sequence";
          magnitude=Math.abs(change)*4;
        }else{
          const a=ink(before.m),b=ink(after.m);
          for(const [j,base] of channels(part.color).entries()){
            const step=base*.52*delta;
            if(Math.abs(b[j]-a[j]-step)>1.01)return "sequence";
            magnitude=Math.max(magnitude,Math.abs(step));
          }
        }
        // Below two world units or eight channel levels, rounding and
        // half-resolution sampling cannot reliably establish visibility.
        if(magnitude>=8){
          need[i]=1;
          support[i]+=Math.min(before.area,after.area);
        }
      }
    }
  }
  for(const [key,needed] of expected){
    if(needed.some((required,i)=>required && seen.get(key)![i]<12))return "sequence";
  }
}
