import {compileCue,type Mechanism} from "@ls/choreography";
import type {Stage} from "@ls/catalog";
import {displayStage} from "./stageLayout.ts";

export type Channel = {id:string;stage:Stage;storageKey?:string;contentVersion?:string};
export type Position = {index:number;progress:number};

// One ordinal across instrument, trace and companion views. Short tracks
// hold their final image without repeating their last line of speech.
export function timeline(channels:Channel[],motion?:Mechanism,description=""){
  const tracks=channels.map(c=>({...c,stage:displayStage(c.stage)}));
  const count=Math.max(motion?1:0,...tracks.map(t=>t.stage.cues.length));
  const pair=tracks.length===2 && tracks.some(t=>t.stage.title?.startsWith("A · ")) &&
    tracks.some(t=>t.stage.title?.startsWith("B · "));
  const cues=Array.from({length:count},(_,index)=>{
    const lines=new Map<string,string>();
    let duration=0;
    for(const {stage,id} of tracks){
      const cue=stage.cues[index];
      if(!cue)continue;
      duration=Math.max(duration,compileCue(cue).duration);
      const text=cue.caption.trim();
      if(text && !lines.has(text))lines.set(text,id);
    }
    // The computed history repeats the model readout with a tick prefix.
    // Keep the timestamped evidence and preserve any differing readings.
    for(const line of lines.keys()){
      const reading=line.replace(/^Tick \d+ · /,"");
      if(reading!==line)lines.delete(reading);
    }
    if(pair && lines.size===2){
      // Keep shared lines once, but identify each side of a divergence.
      lines.clear();
      for(const t of [...tracks].sort((a,b)=>a.stage.title.localeCompare(b.stage.title)))
        lines.set(t.stage.title.slice(0,4)+t.stage.cues[index].caption.trim(),t.id);
    }
    const text=tracks.length?[...lines.keys()].join(" "):description;
    if(lines.size>1)duration=Math.max(duration,compileCue({caption:text}).duration);
    return {lines:[...lines],text,duration};
  });
  const reading=cues.reduce((n,c)=>n+c.duration,0);
  const total=Math.max(reading,motion?.duration??0);
  let elapsed=0;
  const steps=cues.map(c=>{
    const start=elapsed;
    const duration=reading?c.duration*total/reading:total;
    elapsed+=duration;
    return {...c,duration,start};
  });
  // Stable ordering makes a focus change or a reflow transparent to playback.
  const keys=tracks.map(t=>t.storageKey??t.id).sort();
  const key=JSON.stringify([keys,motion?.key,count]);
  const storage=tracks.length?tracks.every(t=>t.storageKey)?
    tracks.length===1 && !motion?tracks[0].storageKey:"dyui.timeline."+key:undefined:
    motion?"dyui.motion."+motion.key:undefined;
  const aligned=tracks.length===2 && tracks.every(({stage})=>
    stage.structure==="comparison" && stage.cues.length===count &&
    stage.cues.every(c=>c.routes?.length===1) &&
    stage.actors.length===tracks[0].stage.actors.length &&
    stage.actors.every((a,i)=>a.id===tracks[0].stage.actors[i].id && a.label===tracks[0].stage.actors[i].label));
  const pairedWiring=!!pair && tracks.every(t=>!!t.stage.studio?.semantic?.wiring);
  return {key,steps,total,storage,tracks,motion,aligned,pairedWiring};
}

// Map shared departure, transit and arrival to the local caption clock.
// Hit testing records this local time, so later sampling needs no peer.
export function alignedProgress(cue:ReturnType<typeof compileCue>,p:number){
  if(cue.traces.length!==1 || p===0 || p===1)return p;
  const trace=cue.traces[0],start=trace.start/cue.duration,end=(trace.start+trace.duration)/cue.duration;
  if(p<.2)return start*p/.2;
  if(p>.9)return end+(1-end)*(p-.9)/.1;
  return start+(end-start)*(p-.2)/.7;
}

export type Timeline=ReturnType<typeof timeline>;

export type Opening={
  source:"cache"|"lesson"|"model";title:string;
  steps:{caption:string;readings:{key:string;text:string}[]}[];
};

// A provisional cue can advance only its exact, committed counterpart.
// Repairs which change even a single reading start from the beginning.
export function afterOpening(plan:Timeline,opening?:Opening){
  if(!opening?.steps.length)return 0;
  const n=opening.steps.length;
  const matched=plan.tracks.some(({stage})=>stage.title===opening.title && stage.cues.length>n &&
    opening.steps.every(({caption,readings},i)=>{
      const cue=stage.cues[i];
      if(cue.caption!==caption)return false;
      if(opening.source==="lesson")return cue.states?.length===readings.length &&
        readings.every(({key,text})=>cue.states?.some(s=>s.id===key && s.id+" "+s.value===text));
      const marks=stage.studio?.frames[i]?.filter(m=>m[0]==="text" &&
        (opening.source==="cache"?/^line\d+$/:/^v-/).test(m[1]));
      return marks?.length===readings.length && readings.every(({key,text})=>
        marks.some(m=>m[1]===key && m[4]===text));
    }));
  return matched?n:0;
}

// A held selection belongs to a particular committed version. During review
// it may seed the paused cue, without moving the live playback checkpoint.
export function heldCue(plan:Timeline,selection?:{nodeId:string;contentVersion:string;regionId?:string}|null){
  if(!selection?.contentVersion || !selection.regionId)return;
  const match=/^cue-(\d+)(?:-|$)/.exec(selection.regionId);
  if(!match)return;
  const index=Number(match[1]);
  const track=plan.tracks.find(t=>t.id===selection.nodeId && t.contentVersion===selection.contentVersion);
  if(track?.stage.cues[index])return index;
}

export function restorePosition(plan:Timeline,read:(key:string)=>string|null):Position|undefined{
  function readStage(key:string,count:number){
    const raw=read(key);
    if(raw===null)return;
    const entry=JSON.parse(raw);
    const index=typeof entry==="number"?entry:entry?.index;
    const progress=typeof entry==="number"?1:entry?.progress;
    if(index===0 && progress===0)return;
    if(Number.isInteger(index) && index>=0 && index<count && Number.isFinite(progress) && progress>=0 && progress<=1)
      return {index,progress};
  }
  if(!plan.storage)return;
  if(!plan.tracks.length){
    const value=read(plan.storage);
    if(value!==null && Number.isFinite(+value) && +value>=0 && +value<=plan.total)
      return {index:0,progress:+value/plan.total};
    return;
  }
  const saved=readStage(plan.storage,plan.steps.length);
  if(saved || plan.tracks.length===1)return saved;
  // Prior releases saved independent positions. Prefer the longest track,
  // break ties by identity and apply one validated position to the pair.
  for(const t of [...plan.tracks].sort((a,b)=>b.stage.cues.length-a.stage.cues.length || a.id.localeCompare(b.id))){
    const legacy=readStage(t.storageKey!,t.stage.cues.length);
    if(legacy)return legacy;
  }
}
