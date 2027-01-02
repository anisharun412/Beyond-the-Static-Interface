import {createContext,useContext,useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import type {ExplanationPlayback,PlaybackSample} from "@ls/presentation";
import {afterOpening,heldCue,restorePosition,type Timeline,type Position,type Opening} from "./cinematicTimeline";
import {narrate} from "./narration";
import "./cinematic.css";

export type CinemaHost={
  dock:HTMLElement|null;active:boolean;voice:boolean;rate:number;
  setVoice:(v:boolean)=>void;setRate:(n:number)=>void;
  available:(v:boolean)=>void;
  bookmark?:PlaybackSample;
  opening?:Opening;
  cursor?:{current:PlaybackSample|undefined};
  persist?:(sample:PlaybackSample)=>void;
  review?:{id:string;play:boolean;selection?:ExplanationPlayback["selection"];setPlaying:(v:boolean)=>void;ended:()=>void};
};
type Sample=Position & {pairedWiring:boolean;aligned:boolean;running:boolean;reduced:boolean;fraction:number;pause:()=>void};
const Clock=createContext<Sample|null>(null);
export const useCinema=()=>useContext(Clock);

function initial(plan:Timeline,key:string,reduced:boolean,host?:CinemaHost){
  const review=host?.review;
  let saved:Position|undefined;
  let error="";
  const mark=host?.cursor?.current??host?.bookmark;
  try{if(!review)saved=mark && mark.key===plan.key && plan.steps[mark.index] && mark.progress>=0 && mark.progress<=1
    ?mark:restorePosition(plan,k=>localStorage.getItem(k));}
  catch{error="Could not read playback position.";}
  const play=review?review.play:!reduced && !saved && !document.hidden;
  const held=review && !play?heldCue(plan,review.selection):undefined;
  const start=review || saved?0:afterOpening(plan,host?.opening);
  return {key,index:held??saved?.index??start,progress:reduced && !play?1:saved?.progress??(play?0:1),play,error};
}

export function StageGroup({children,plan,host,ready=true,onCaption}:{
  children:ReactNode;plan:Timeline;host?:CinemaHost;ready?:boolean;
  onCaption?:(id:string,index:number)=>void
}){
  const [reduced,setReduced]=useState(()=>matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [localVoice,setLocalVoice]=useState(false);
  const [localRate,setLocalRate]=useState(1);
  const voice=host?.voice??localVoice,rate=host?.rate??localRate;
  const setVoice=host?.setVoice??setLocalVoice,setRate=host?.setRate??setLocalRate;
  const review=host?.review;
  const key=plan.key+"/"+(review?.id??"live");
  const [state,set]=useState(()=>initial(plan,key,reduced,host));
  const current=state.key===key?state:initial(plan,key,reduced,host);
  if(current!==state)set(current);
  const {index,progress,play,error}=current;
  const cue=plan.steps[index];
  const active=!!cue && (host?.active??true);
  const running=active && ready && play;
  const last=index===plan.steps.length-1;
  const end=last && progress===1 && !play;
  const fraction=cue?(cue.start+progress*cue.duration)/plan.total:0;
  const stage=!!plan.tracks.length;
  const [speaking,setSpeaking]=useState(false);
  const saveKey=review?undefined:plan.storage;
  const latest=useRef({index,progress,fraction});
  const persist=useRef(host?.persist);
  const finish=useRef(review?.ended);
  const speech=useRef<{phase:"waiting"|"speaking"|"done";word?:number}>({phase:"done"});
  const bookmark=useRef({key:"",index:-1,word:0});
  const pause=()=>{set(s=>s.play?{...s,play:false}:s);review?.setPlaying(false);};
  function seek(n:number,p=1){
    bookmark.current.index=-1;
    pause();
    set(s=>({...s,index:Math.max(0,Math.min(plan.steps.length-1,n)),progress:p,play:false}));
  }
  function toggle(){
    if(play){pause();return;}
    if(progress===1)bookmark.current.index=-1;
    set(s=>({...s,index:end?0:s.index,progress:s.progress===1?0:s.progress,play:true}));
    review?.setPlaying(true);
  }
  useLayoutEffect(()=>{
    host?.available(active);
    return ()=>host?.available(false);
  },[active,host?.available]);
  useLayoutEffect(()=>{
    finish.current=review?.ended;
    latest.current={index,progress,fraction};
    persist.current=host?.persist;
    if(!review && ready && cue && host?.cursor)host.cursor.current={key:plan.key,index,progress};
  });
  useLayoutEffect(()=>{
    if(!active || document.hidden)set(s=>s.play?{...s,play:false}:s);
  },[active,key]);
  useLayoutEffect(()=>{
    const media=matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(media.matches);
    if(!active)return;
    function change(){
      setReduced(media.matches);
      if(media.matches){pause();set(s=>({...s,progress:1}));}
    }
    function hide(){if(document.hidden)pause();}
    function shortcut(e:KeyboardEvent){
      if(e.defaultPrevented || e.altKey || e.metaKey || e.shiftKey || e.ctrlKey || e.isComposing || !ready ||
        !(e.target instanceof Element) || e.target.closest("textarea,select,input,[contenteditable=true]") ||
        !e.target.closest(".field,.live-stage,.cinematic"))return;
      if(e.key===" " && !e.target.closest("button,[role=button]")){
        e.preventDefault();toggle();
      }else if(e.key==="ArrowLeft" || e.key==="ArrowRight"){
        e.preventDefault();const by=e.key==="ArrowLeft"?-1:1;
        if(stage)seek(index+by);
        else seek(0,Math.max(0,Math.min(1,latest.current.progress+by*.05)));
      }
    }
    const stop=()=>pause();
    function interrupt(e:Event){
      if(e.target instanceof Element && e.target.closest(".field .node"))pause();
    }
    document.addEventListener("pointerdown",interrupt,true);
    document.addEventListener("click",interrupt,true);
    document.addEventListener("keydown",shortcut,true);
    document.addEventListener("visibilitychange",hide);
    window.addEventListener("blur",stop);
    media.addEventListener("change",change);
    return ()=>{
      document.removeEventListener("keydown",shortcut,true);
      document.removeEventListener("pointerdown",interrupt,true);
      document.removeEventListener("click",interrupt,true);
      document.removeEventListener("visibilitychange",hide);
      window.removeEventListener("blur",stop);
      media.removeEventListener("change",change);
    };
  },[key,active,ready,index,play,end,stage,review?.setPlaying]);

  // Checkpoint the last rendered sample on interruption and before replacing
  // this group. A history replay never overwrites the live return position.
  useLayoutEffect(()=>{
    if(!saveKey || !cue || !ready)return;
    function checkpoint(){
      const p=latest.current;
      // A paused mechanism can be scrubbed all the way back to zero.
      if(!p.index && !p.progress && (stage || play))return;
      persist.current?.({key:plan.key,index:p.index,progress:p.progress});
      try{
        localStorage.setItem(saveKey!,stage?JSON.stringify({index:p.index,progress:p.progress}):String(p.fraction*plan.total));
      }catch{set(s=>({...s,error:"Playback position could not be saved."}));}
    }
    // A seek while paused does not change play. Save the new sample before
    // another view can open, and avoid a timer writing the same idle frame.
    if(!play){checkpoint();return;}
    const id=window.setInterval(checkpoint,750);
    window.addEventListener("pagehide",checkpoint);
    return ()=>{clearInterval(id);window.removeEventListener("pagehide",checkpoint);checkpoint();};
  },[saveKey,play,stage,plan.total,key,ready,play?null:index,play?null:progress]);

  useLayoutEffect(()=>{
    if(!running || !voice || !cue?.text){
      speech.current={phase:"done"};
      if(!voice)bookmark.current.index=-1;
      return;
    }
    speech.current={phase:"waiting"};
    const previous=bookmark.current;
    const offset=previous.key===key && previous.index===index && latest.current.progress>0?previous.word:0;
    bookmark.current={key,index,word:offset};
    const start=performance.now();
    const cancel=narrate(cue.text.slice(offset),()=>{
      speech.current.phase="speaking";
      performance.measure("dyui.narration.start",{start});
      setSpeaking(true);
    },ok=>{
      speech.current={phase:"done"};
      bookmark.current.index=-1;
      setSpeaking(false);
      if(!ok){
        setVoice(false);
        set(s=>({...s,error:"Local voice unavailable. Captions remain on."}));
      }
    },rate,position=>{
      const word=offset+position;
      bookmark.current.word=word;
      speech.current.word=word/cue.text.length;
    });
    return ()=>{cancel();setSpeaking(false);};
  },[running,key,index,voice,rate,cue?.text,setVoice]);

  useLayoutEffect(()=>{
    if(!running)return;
    let previous=performance.now(),frame:number;
    function tick(now:number){
      if(document.hidden){pause();return;}
      const dt=now-previous;
      if(dt>=1000/36){
        previous=now;
        const p=latest.current.progress;
        const {phase,word}=speech.current;
        // Hold the first frame until local audio starts. Word events gently
        // pace the clock without jumping on sparse or absent boundaries.
        if(p<1 && phase!=="waiting"){
          const pace=word===undefined?1:Math.max(.65,Math.min(1.65,1+3*(word-p)));
          set(s=>({...s,progress:Math.min(1,p+Math.min(dt,140)*rate*pace/cue.duration)}));
        }else if(phase==="done"){
          if(last){
            set(s=>({...s,play:false}));
            finish.current?.();
          }else set(s=>({...s,index:index+1,progress:0}));
          return;
        }
      }
      frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[running,index,key,last,rate,cue?.duration]);

  const controls=active && <div className="cinematic" role="group" aria-label="Cinematic playback" inert={host && !ready}
    data-speaking={speaking} onClick={e=>e.stopPropagation()}>
    {(cue.text || error) && <div key={index} className="cinematic-caption" aria-live={voice?"off":"polite"}>
      {error && <span role="status">{error} </span>}
      {cue.lines.length?cue.lines.map(([line,id])=>onCaption && !review?
        <button type="button" key={id} onClick={()=>{pause();onCaption(id,index);}}>{line}</button>:
        <span key={id}>{line} </span>):cue.text}
    </div>}
    <div className={stage?"cinematic-row":"cinematic-row part-controls"}>
      {stage && <button type="button" aria-label="Previous cue" disabled={!index} onClick={()=>seek(index-1)}>‹</button>}
      <button type="button" className="stage-play" onClick={toggle}>{play?"Pause":end?"Replay":stage?"Play":"Resume"}</button>
      {stage && <button type="button" aria-label="Next cue" disabled={last} onClick={()=>seek(index+1)}>›</button>}
      {stage?<div className="cue-list">{plan.steps.map((c,i)=><button type="button" key={i}
          title={c.text} aria-label={"Cue "+(i+1)} aria-current={i===index || undefined}
          onClick={()=>seek(i)}><i style={{width:100*(i===index?progress:i<index?1:0)+"%"}}/></button>)}</div>:
        <input type="range" aria-label="Illustration time" min={0} max={plan.total} step={1}
          value={Math.round(fraction*plan.total)} onChange={e=>seek(0,e.currentTarget.valueAsNumber/plan.total)}
          aria-valuetext={(fraction*plan.total/1000).toFixed(1)+" seconds"}/>}
      <span>{stage?(index+1)+" / "+plan.steps.length:(fraction*plan.total/1000).toFixed(1)+" s"}</span>
      <select aria-label="Playback speed" value={rate} onChange={e=>setRate(Number(e.currentTarget.value))}>
        {[.5,.75,1,1.25,1.5,2].map(n=><option key={n} value={n}>{n}×</option>)}
      </select>
      {cue.text && <button type="button" aria-pressed={voice} onClick={()=>{
        set(s=>({...s,error:""}));setVoice(!voice);
      }}>Voice {voice?"on":"off"}</button>}
    </div>
  </div>;
  return <Clock.Provider value={cue?{aligned:plan.aligned,pairedWiring:plan.pairedWiring,index,progress,running,reduced,fraction,pause}:null}>
    {children}
    {host?host.dock && createPortal(controls,host.dock):controls}
  </Clock.Provider>;
}
