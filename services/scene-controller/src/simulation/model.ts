import {checkStudio,luminance,type Studio} from "@ls/catalog";
import {executeModel,formatReading,InvalidSimulation,parseModel,type ModelRun} from "@ls/simulation";
import {drawingIssue} from "../drawing-review.ts";
import {dark,drawing,move,pen,round} from "./art.ts";
import {placeArtwork} from "./bindings.ts";
import {equationArtwork} from "./model-art.ts";
import {checkChargeTrace} from "./rc-reference.ts";
import {checkThermalTrace} from "./thermal-reference.ts";
import {projectLayers} from "./film-design.ts";

type Signal=ModelRun["signals"][number];
function fail(message:string):never{throw new InvalidSimulation(message);}
function read(s:Signal,tick:number){
  return formatReading(s.values[tick])+(s.unit?" "+s.unit:"");
}
function level(s:Signal,tick:number){
  const k=Math.floor(tick),next=Math.min(s.values.length-1,k+1);
  const value=s.values[k]+(s.values[next]-s.values[k])*(tick-k);
  return (value-s.min)/(s.max-s.min);
}
function marker(view:Studio,i:number,id:string,s:Signal,stride:number,dx:number,dy:number,angle:number){
  if(!view.frames[i].some(m=>m[1]===id) ||
    view.tracks?.some(t=>t.frame===i && ("id" in t?t.id===id:t.members.includes(id))))
    fail("Drive one existing art shape without another animation.");
  move(view,i,{id},t=>{
    const fraction=level(s,Math.max(0,i-1+t)*stride);
    return [dx*fraction,dy*fraction,angle*fraction];
  });
}

// A model controls no host surfaces. The worker contributes geometry and
// placement only. Every displayed number comes from the broker's execution.
function authored(view:Studio,run:ModelRun,output:unknown,ink:string,accent:string){
  const ports=placeArtwork(view,output);
  const signals=new Map(run.signals.map(s=>[s.key,s]));
  const drives=new Map<string,string>();
  for(const [i,frame] of ports.entries()){
    const a=pen(view.frames[i]),tick=i*run.stride;
    const seen=new Set<string>();
    for(const port of frame){
      if(port[0]==="rig" || port[0]==="follow")fail("Use drive with a declared signal in this model.");
      const id=port[0]+":"+port[1];
      if(seen.has(id))fail("Duplicate binding "+port[1]+".");
      seen.add(id);
      const key=port[0]==="drive"?port[2]:port[1];
      const signal=signals.get(key);
      if(!signal)fail("Declare signal "+key+" before binding it.");
      if(port[0]==="drive"){
        const [,name,,dx,dy,angle]=port;
        if(drives.has(name) && drives.get(name)!==key)fail("Keep a driven mark on the same signal.");
        drives.set(name,key);
        marker(view,i,"art-"+name,signal,run.stride,dx,dy,angle);
      }else if(port[0]==="bar"){
        const [,name,x,y,w,h,color]=port;
        if(x+w>480 || y+h>240)fail("Keep the full gauge inside the canvas.");
        const fraction=level(signal,tick);
        if(fraction>0)view.frames[i].push(["rect","bar-"+name,x,y,w*fraction,h,color??accent,0]);
      }else{
        const [,name,x,y,size,color]=port;
        a.value("v-"+name,x,y,signal.label,read(signal,tick),color??ink,size);
      }
    }
    const missing=run.signals.filter(s=>!seen.has("bind:"+s.key));
    if(missing.length)fail("Use bind for every signal on every cue. Missing "+missing.map(s=>s.key).join(", ")+".");
  }
}

// This view can stand alone after a failed layout or accompany a custom
// drawing. Histories contain only the calculated samples up to this cue.
function instruments(view:Studio,run:ModelRun,ink:string,accent:string,gauges:boolean,companion:boolean){
  const count=run.signals.length;
  const expanded=companion && count<=2;
  const light=luminance(view.background)>.179;
  for(const [i,frame] of view.frames.entries()){
    const tick=i*run.stride,a=pen(frame);
    a.value("tick",240,14,"Tick",tick,ink,expanded?15:12);
    for(const [j,s] of run.signals.entries()){
      const y=28+(j+.5)*202/count,h=Math.min(116,148/count);
      const label=read(s,tick),size=Math.min(16,360/(s.label.length+label.length+2));
      const series=expanded && j===1?(light?"#a24412":"#ffba77"):accent;
      if(expanded){
        a.value("v-"+s.key,240,y-82/count,s.label,label,ink,
          Math.min(18,Math.floor(635/(s.label.length+label.length+2))));
      }else a.value("v-"+s.key,124,y,s.label,label,ink,Math.max(8,size));
      if(gauges){
        const end=248+208*level(s,tick);
        a.line("rail"+j,248,y,456,y,ink,2);
        if(end>248.01)a.line("level"+j,248,y,end,y,accent,9);
        a.dot("indicator"+j,end,y,7,accent);
        continue;
      }
      const left=expanded?24:248,baseline=expanded?y+86/count:y+h/2;
      const x=(k:number)=>left+(456-left)*k/(s.values.length-1);
      const at=(k:number)=>baseline-(expanded?118/count:h)*level(s,k);
      a.line("axis"+j,left,baseline,456,baseline,expanded?(light?"#8395ac":"#4a637b"):ink,.75);
      if(tick){
        // Downsample only the display line, retaining both endpoints.
        const n=Math.min(24,tick);
        const d=Array.from({length:n+1},(_,k)=>{
          const sample=Math.round(k*tick/n);
          return (k?"L":"M")+round(x(sample))+" "+round(at(sample));
        }).join("");
        a.path("trace"+j,d,series,expanded?3:2);
      }
      if(expanded){
        for(let k=0;k<tick;k+=run.stride)a.dot("past"+j+"-"+k,x(k),at(k),3,series);
      }
      a.dot("sample"+j,x(tick),at(tick),expanded?5:4,series);
    }
  }
}

export function auditModel(view:Studio,run:ModelRun){
  if(view.frames.length!==run.frames.length)fail("Missing model frame.");
  if(view.steps.length!==run.steps.length || view.steps.some((caption,i)=>caption!==run.steps[i]))
    fail("Model captions no longer match the executed sequence.");
  for(const [i,frame] of view.frames.entries()){
    for(const signal of run.signals){
      const id="v-"+signal.key;
      const m=frame.find(m=>m[1]===id);
      if(m?.[0]!=="text" || m[7]!==signal.label ||
        m[4]!==signal.label+" "+read(signal,i*run.stride) ||
        view.tracks?.some(t=>t.frame===i && ("id" in t?t.id===id:t.members.includes(id))))
        fail("Incorrect computed signal "+signal.key+".");
    }
  }
}

export function simulateModel(input:unknown,output?:unknown,allowFallback=false,prompt="",effects?:Parameters<typeof projectLayers>[2]){
  const p=parseModel(input),run=executeModel(p);
  checkChargeTrace(prompt,run);
  checkThermalTrace(prompt,run);
  const paired=p.paired || !!p.companionLayout;
  const background=p.background??dark,light=luminance(background)>.179;
  const ink=light?"#12233b":"#eff8ff",accent=p.accent??(light?"#006e77":"#52e3cc");
  let standard=!p.layout && !p.art;
  const views=[p.layout??p.art,...(paired?[p.companionLayout]:[])].map((layout,j)=>{
    const title=j?(layout?"Signals · "+p.title:"Signal history"):p.title;
    // Shared captions let the timeline narrate once. The evidence and
    // its selectable readouts remain available in each independent view.
    const steps=run.steps;
    const compile=(custom:boolean)=>{
      const view=drawing(title,steps,background);
      if(custom){
        const geometry=Array.isArray(layout)?equationArtwork(layout,run):Array.isArray(output)?output[j]:null;
        if(!geometry)fail("Layout evaluation failed. Use a short JS body with bind and valid shapes.");
        authored(view,run,geometry,ink,accent);
        if(!j && effects)projectLayers(view,run,effects);
      }else instruments(view,run,ink,accent,paired && j===0,j===1);
      auditModel(view,run);
      const checked=checkStudio(view);
      const issue="error" in checked?checked.error:drawingIssue(view);
      if(issue)fail(issue);
      return view;
    };
    try{return compile(!!layout);}
    catch(error){
      if(!layout || !allowFallback || !(error instanceof InvalidSimulation))throw error;
      if(!j)standard=true;
      return compile(false);
    }
  });
  const summary="Illustrative model · "+p.assumption+"\n\n"+run.steps.join("\n\n")+
    "\n\nFinal readings · "+run.signals.map(s=>s.label+" "+read(s,s.values.length-1)).join(" · ");
  return {views,summary,standard};
}
