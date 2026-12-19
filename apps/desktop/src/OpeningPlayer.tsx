import {useEffect,useLayoutEffect,useRef,useState} from "react";
import type {Opening} from "./cinematicTimeline";
import "./opening.css";

// A transient reading surface. It has no scene IDs or grounding authority.
export function OpeningPlayer({opening,ready,failed,onOpen,onDismiss,active}:{
  opening:Opening;ready:boolean;failed:boolean;active:boolean;onOpen:(count:number)=>void;onDismiss:()=>void;
}){
  const [index,setIndex]=useState(0);
  const [selected,select]=useState("");
  const [paused,setPaused]=useState(()=>document.hidden || !document.hasFocus() ||
    matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [ended,setEnded]=useState(false);
  const held=useRef(paused);
  const sent=useRef(false);
  const handoff=useRef(onOpen);
  const step=opening.steps[index];
  const last=index===opening.steps.length-1;
  function hold(){
    held.current=true;
    setPaused(true);
  }
  function inspect(n:number,key=""){
    hold();
    select(key);
    setIndex(n);
    setEnded(false);
  }
  function finish(){
    if(!active || !ready || sent.current)return;
    sent.current=true;
    handoff.current(index+1);
  }
  useLayoutEffect(()=>{handoff.current=onOpen;});
  useLayoutEffect(()=>{if(!active)hold();},[active]);
  useLayoutEffect(()=>{
    performance.mark("dyui:opening");
    const media=matchMedia("(prefers-reduced-motion: reduce)");
    function quiet(){if(media.matches || document.hidden)hold();}
    media.addEventListener("change",quiet);
    document.addEventListener("visibilitychange",quiet);
    window.addEventListener("blur",hold);
    return ()=>{
      window.removeEventListener("blur",hold);
      document.removeEventListener("visibilitychange",quiet);
      media.removeEventListener("change",quiet);
    };
  },[]);
  // Incoming readiness must never restart this reading interval.
  useEffect(()=>{
    if(paused || ended)return;
    const ms=Math.min(6500,Math.max(2400,step.caption.split(/\s+/).length*300));
    const timer=setTimeout(()=>{if(!held.current)setEnded(true);},ms);
    return ()=>clearTimeout(timer);
  },[step,paused,ended]);
  useEffect(()=>{
    if(!ended || paused || held.current || document.hidden)return;
    if(ready){finish();return;}
    if(!last){setIndex(index+1);setEnded(false);}
  },[index,paused,ended,ready,last]);
  function toggle(){
    if(!paused){hold();return;}
    if(ready){finish();return;}
    held.current=false;
    select("");
    setPaused(false);
  }
  return <div className="desk-thread opening-thread" style={active?undefined:{display:"none"}}>
    <div><section className="opening" aria-label="Opening preview" data-held={paused} data-ready={ready}
      onKeyDown={e=>{
        if(e.key==="ArrowRight" || e.key==="ArrowLeft"){
          e.preventDefault();
          inspect(Math.min(opening.steps.length-1,Math.max(0,index+(e.key==="ArrowRight"?1:-1))));
        }
      }}>
      <header><span>{opening.source==="lesson"?"Walkthrough":opening.source==="cache"?"Cache trace":"Computed model"}</span>
        <span>Opening · {index+1} / {opening.steps.length}</span></header>
      <h2>{opening.title}</h2>
      <div className="opening-readings">
        {step.readings.map(({key,text})=><button type="button" key={key}
          aria-pressed={key===selected} onPointerDown={hold} onFocus={hold} onClick={()=>inspect(index,key===selected?"":key)}
          data-changed={index>0 && !opening.steps[index-1].readings.some(r=>r.key===key && r.text===text)}>
          <span key={text}>{text}</span></button>)}
      </div>
      <p aria-live="polite">{step.caption}</p>
      <footer>
        <div>
          <button type="button" aria-label="Previous opening cue" disabled={!index} onClick={()=>inspect(index-1)}>‹</button>
          <button type="button" onClick={toggle}>{paused?(ready?"Continue to scene":"Resume"):"Pause"}</button>
          <button type="button" aria-label="Next opening cue" disabled={last} onClick={()=>inspect(index+1)}>›</button>
        </div>
        <span role="status">{ready?"Scene ready":failed?"Opening only · unsaved":
          last && ended?"Holding this step until the scene is ready":"Preparing the scene…"}</span>
        {failed && !ready && <button type="button" onClick={onDismiss}>Close preview</button>}
      </footer>
    </section></div>
  </div>;
}
