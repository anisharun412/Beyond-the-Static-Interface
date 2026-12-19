import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { sampleLayer, type Stage } from "@ls/catalog";
import { narrate } from "./narration";
import { arrival, cameraAt, compileCue, frameShot, sampleCue } from "@ls/choreography";
import { clamp, composeStage, displayStage, ease, foreground, requiresCut, transfers } from "./stageLayout";
import {designStage,waterMark,waterRole} from "./stageDesign";
import {StageArt,WaterMark} from "./StageArt";
import { useStageClock, useStageControls } from "./StageGroup";
import { Assembly } from "./Assembly";
import "./stage.css";
import {StudioView,TraceView} from "./AuthoredView";

type Actor=Stage["actors"][number];
export const palette=["#41cfc2","#ff9b63","#82abff","#ca96ff","#f8ce53","#7be097"];

// A drawing can be reused as an actor, an environmental plane or the
// object carried along a causal path. No SVG markup comes from the agent.
export const Art=memo(function Art({actor,time,viewBox="0 0 100 100"}:{actor:Actor;time:number;viewBox?:string}) {
  if(!actor.layers) return <span aria-hidden="true">{actor.glyph ?? actor.label.slice(0,1)}</span>;
  return <svg viewBox={viewBox} aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
    <Layers layers={actor.layers} time={time}/>
  </svg>;
});

export function Layers({layers,time}:{layers:NonNullable<Actor["layers"]>;time:number}){
  return <g strokeLinecap="round" strokeLinejoin="round">{layers.map((l,i)=>{
      const delay=(l.delay??0)/100;
      const t=clamp((time-delay)/(1-delay));
      const [x,y,angle,scale,opacity]=sampleLayer(l.frames??[],t);
      return <g key={i} transform={`translate(${50+x} ${50+y}) rotate(${angle}) scale(${scale/100}) translate(-50 -50)`}
        opacity={opacity/100} fill={l.fill??"none"} stroke={l.stroke} strokeWidth={l.width??1.5}
        strokeDasharray={l.draw?"1 1":undefined} strokeDashoffset={l.draw?1-t:undefined}>
        {l.circle ? <circle cx={l.circle[0]} cy={l.circle[1]} r={l.circle[2]} pathLength="1"/> : <path d={l.path} pathLength="1"/>}
      </g>;
    })}</g>;
}

// Tiny particles are often drawn at their physical size inside the local
// square. Fit a static cluster to the courier window, preserving proportions.
// Paths and keyframes retain the whole authored motion envelope.
function cargoBox(layers:NonNullable<Actor["layers"]>){
  const full="0 0 100 100";
  if(layers.some(l=>!l.circle || l.frames))return full;
  const bounds=layers.map(l=>{
    const [x,y,r]=l.circle!;
    const pad=r+(l.stroke?(l.width??1.5)/2:0);
    return [x-pad,y-pad,x+pad,y+pad];
  });
  const [x,y,r,b]=[0,1,2,3].map(i=>(i<2?Math.min:Math.max)(...bounds.map(a=>a[i])));
  const extent=Math.max(16,(r-x)*1.55,(b-y)*1.55);
  return extent>=100?full:[(x+r-extent)/2,(y+b-extent)/2,extent,extent].join(" ");
}

export function artworkAt(stage:Stage,actor:Actor,index:number){
  for(let i=index;i>=0;i--){
    const change=stage.cues[i].changes?.find(c=>c.id===actor.id);
    if(change)return {...actor,layers:change.layers};
  }
  return actor;
}

function recalled(key:string|undefined,total:number) {
  if(key) try {
    const raw=localStorage.getItem(key);
    if(raw===null)return;
    const entry=JSON.parse(raw);
    const n=typeof entry==="number"?entry:entry.index;
    const progress=typeof entry==="number"?1:entry.progress;
    // Older builds checkpointed the first frame before the actors appeared.
    // A resize or transition from chat can recreate this view immediately.
    if(n===0 && progress===0)return;
    if(Number.isInteger(n) && n>=0 && n<total && Number.isFinite(progress) && progress>=0 && progress<=1)
      return {index:n,progress};
  } catch { /* Storage is optional in preview and private windows. */ }
}

export function LiveStage({stage:program,interactive,selected,storageKey}:{
  stage:Stage;interactive:boolean;selected?:string;storageKey?:string;
}) {
  const stage=useMemo(()=>displayStage(program),[program]);
  const area=useRef<HTMLDivElement>(null);
  const [box,setBox]=useState({width:0,height:0});
  const [reduced,setReduced]=useState(()=>matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [saved]=useState(()=>interactive?recalled(storageKey,stage.cues.length):undefined);
  const [index,setIndex]=useState(saved?.index??0);
  const [running,setRunning]=useState(interactive && saved===undefined && !reduced);
  const [progress,setProgress]=useState(reduced?1:saved?.progress??(running?0:1));
  const [voice,setVoice]=useState(false);
  const [error,setError]=useState("");
  const [spoken,setSpoken]=useState(false);
  const cue=stage.cues[index];
  const last=index===stage.cues.length-1;
  const design=useMemo(()=>designStage(stage),[stage]);
  const background=design?.paper??stage.background??"#fbfaf4";
  const ink=design?.ink??foreground(background);
  const [labelHeight,setLabelHeight]=useState(36);
  const topology=useMemo(()=>{
    if(!stage.structure)return;
    const edges=new Map<string,{from:string;to:string}>();
    for(const c of stage.cues)for(const {from,to} of c.routes??[])edges.set(from+":"+to,{from,to});
    return [...edges.values()];
  },[stage]);
  const layout=useMemo(()=>composeStage(stage,design,cue,box.width,box.height,labelHeight,topology),[stage,design,cue,box,labelHeight,topology]);
  const previous=useMemo(()=>composeStage(stage,design,stage.cues[Math.max(index-1,0)],box.width,box.height,labelHeight,topology),[stage,design,index,box,labelHeight,topology]);
  const cut=useMemo(()=>index>0 && requiresCut(previous,layout),[previous,layout,index]);
  const routes=useMemo(()=>transfers(cue,layout),[cue,layout]);
  const cargoBoxes=useMemo(()=>cue.routes?.map(r=>r.cargo && cargoBox(r.cargo)),[cue]);
  const inactive=useMemo(()=>{
    if(!topology || (stage.structure!=="network" && stage.structure!=="comparison" && stage.structure!=="cycle"))return [];
    const seen=stage.cues.slice(0,index).flatMap(c=>c.routes??[]);
    const passed=(e:{from:string;to:string})=>seen.some(s=>s.from===e.from && s.to===e.to);
    return transfers({...cue,routes:topology.filter(e=>(stage.structure==="cycle" || passed(e)) &&
      layout.points.has(e.from) && layout.points.has(e.to) &&
      !cue.routes?.some(r=>r.from===e.from && r.to===e.to))},layout).map(edge=>({...edge,
        completed:stage.structure==="cycle" && passed(edge)}));
  },[cue,layout,stage,index,topology]);
  const timing=useMemo(()=>compileCue(cue),[cue]);
  const elapsed=useRef(progress);
  const pause=()=>setRunning(false);
  const finished=last && progress===1 && !running;
  const [positioned,setPositioned]=useState(!running && !last);

  function seek(n:number,play=false) {
    setPositioned(!play && n!==stage.cues.length-1);
    elapsed.current=play?0:1;
    setProgress(elapsed.current);
    setSpoken(false);
    setIndex(n);
    setRunning(play);
  }
  const dispatch=useStageControls(interactive,action=>{
    if(action.kind==="mute")setVoice(false);
    else if(action.kind==="pause")pause();
    else if(action.kind==="seek")seek(Math.min(stage.cues.length-1,Math.max(0,action.index)));
    else if(action.kind==="replay")seek(0,true);
    else if(!running){
      if(progress<1)setRunning(true);
      else if(!last)seek(positioned?index:index+1,true);
    }
  });
  const hold=()=>dispatch({kind:"pause"});
  const toggle=()=>dispatch({kind:running?"pause":finished?"replay":"play"});
  const stepTo=(index:number)=>dispatch({kind:"seek",index});

  useLayoutEffect(()=>{
    const observer=new ResizeObserver(([{contentRect:{width,height}}])=>setBox({width,height}));
    observer.observe(area.current!);
    const media=matchMedia("(prefers-reduced-motion: reduce)");
    const change=()=>{
      setReduced(media.matches);
      if(media.matches) {pause(); elapsed.current=1;setProgress(1);setPositioned(true);}
    };
    const hide=()=>{if(document.hidden) pause();};
    media.addEventListener("change",change);
    document.addEventListener("visibilitychange",hide);
    return ()=>{
      observer.disconnect();
      media.removeEventListener("change",change);
      document.removeEventListener("visibilitychange",hide);
    };
  },[]);
  useEffect(()=>{
    if(!interactive) {pause();return;}
    if(!storageKey) return;
    function checkpoint(){
      try { localStorage.setItem(storageKey!,JSON.stringify({index,progress:elapsed.current})); }
      catch { setError("Playback position could not be saved."); }
    }
    if(!running){checkpoint();return;}
    const timer=window.setInterval(checkpoint,750);
    window.addEventListener("pagehide",checkpoint);
    return ()=>{window.clearInterval(timer);window.removeEventListener("pagehide",checkpoint);};
  },[index,interactive,storageKey,running]);
  useEffect(()=>{
    if(!running || !interactive || !voice) return;
    setSpoken(false);
    return narrate(cue.caption,()=>{},ok=>{
      if(!ok) {setError("No local voice available. Captions remain on."); setVoice(false);}
      setSpoken(true);
    });
  },[running,interactive,index,voice,cue.caption]);
  useStageClock(running && interactive && !!box.width,index,{
    duration:timing.duration,
    advance(delta){
      if(elapsed.current<1){
        elapsed.current=clamp(elapsed.current+delta);
        setProgress(elapsed.current);
      }
      return elapsed.current===1 && (!voice || spoken);
    },
    finish(){
      if(last) pause();
      else seek(index+1,true);
    }
  });

  const time=reduced?1:progress;
  const sample=sampleCue(timing,progress,reduced);
  const arrived=sample.move===1;
  const [relocated,setRelocated]=useState<number[]>([]);
  // Measure actual label boxes after layout, outside the animation loop.
  // A badge that would obscure a target moves into the caption.
  useLayoutEffect(()=>{
    const board=area.current?.querySelector<HTMLElement>(".stage-board");
    if(!board)return;
    const names=[...board.querySelectorAll<HTMLElement>(".actor-name")];
    const height=Math.max(36,...names.map(el=>el.offsetHeight));
    setLabelHeight(height);
    if(!arrived)return;
    const occupied=[...board.querySelectorAll(".stage-actor,.actor-name")].map(el=>el.getBoundingClientRect());
    const bounds=board.getBoundingClientRect();
    const moveToCaption:number[]=[];
    for(const badge of board.querySelectorAll<HTMLElement>(".route-label")){
      const b=badge.getBoundingClientRect();
      if(b.left<bounds.left || b.right>bounds.right || b.top<bounds.top || b.bottom>bounds.bottom ||
        occupied.some(a=>b.right>a.left && b.left<a.right && b.top<a.bottom && b.bottom>a.top))
        moveToCaption.push(Number(badge.dataset.route));
      else occupied.push(b);
    }
    setRelocated(old=>old.join()===moveToCaption.join()?old:moveToCaption);
  },[layout,arrived]);
  const prior=stage.cues[index-1];
  const camera=stage.cinema?cameraAt(
    prior && frameShot(prior,previous,[]),frameShot(cue,layout,sample.transfers),
    // Interpolate between safe end frames on the same easing clock as
    // changes in blocking. A collision cut swaps its lens at the same time.
    prior && (layout.size!==previous.size || cut)?(cut?Number(sample.move>=.5):sample.move):sample.camera,reduced):undefined;
  const solo=cue.shot && stage.actors.find(a=>layout.points.has(a.id));
  const continuing=solo && prior?.shot && previous.points.has(solo.id);
  const frame=cue.shot?.map((v,i)=>v+((continuing ? prior.shot![i] : v)-v)*(1-ease(sample.camera)));
  let panorama;
  if(solo && frame) {
    const [x,y,k]=frame;
    const width=160/k,height=100/k;
    const viewBox=[Math.max(0,Math.min(160-width,x-width/2)),Math.max(0,Math.min(100-height,y-height/2)),width,height].join(" ");
    const region="cue-"+index+"-"+solo.id;
    panorama=<button className="panorama" type="button" disabled={!interactive} aria-label={solo.label}
      data-region={region} aria-current={selected===region || undefined} onPointerDown={hold} onClick={hold}>
      <Art actor={solo} viewBox={viewBox} time={continuing?1:ease(time*1.25)}/>
      <span>{solo.label}</span>
    </button>;
  }
  const move=ease(sample.move);
  const travel=cut?Number(move>=.5):move;
  const active=routes.filter(r=>sample.transfers[r.index]>0 && sample.transfers[r.index]<1);
  const current=active[0]??(!stage.structure?routes[Math.min(routes.length-1,Math.floor(sample.pulse))]:undefined);
  const accent=stage.cinema?ink:design?.accent??stage.actors.find(a=>a.id===cue.focus)?.color??(ink==="#ffffff"?"#70eed5":"#107269");
  const clock=reduced?1:(index+progress)/stage.cues.length;
  const water=design?.name==="watershed";
  const style={backgroundColor:background,color:ink,"--paper":background,"--ink":ink,"--accent":accent} as CSSProperties;
  return <div className="live-stage" data-structure={stage.structure} data-look={stage.studio?"studio":stage.trace?"trace":stage.cinema?"cinema":design?.name} data-camera={cue.camera} style={style} data-cue={index} data-running={running}
    onKeyDown={event=>{
      if(!interactive || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if(event.key==="ArrowLeft" || event.key==="ArrowRight"){
        event.preventDefault();
        stepTo(index+(event.key==="ArrowLeft"?-1:1));
      } else if(event.key===" " && !(event.target as HTMLElement).closest("button")) {
        event.preventDefault();toggle();
      }
      event.stopPropagation();
    }}>
    <div className="stage-title"><strong data-region="title">{stage.title}</strong>
      <span>{String(index+1).padStart(2,"0")} / {String(stage.cues.length).padStart(2,"0")}</span></div>
    <div className="stage-area" ref={area} tabIndex={interactive?0:undefined} role="group" aria-label="Live explanation">
      {stage.studio?<StudioView scene={stage.studio} time={sample.art} progress={reduced?1:progress} {...{index,interactive,selected,hold}}/>:
       stage.trace?<TraceView trace={stage.trace} {...{index,interactive,selected,hold}}/>:
       panorama ?? <div className="stage-board" style={{width:layout.w,height:layout.h}}>
        {stage.scenery && camera && <svg width={layout.w} height={layout.h} viewBox="0 0 100 100"
          data-scenery="" preserveAspectRatio="none" aria-hidden="true"
          style={{transformOrigin:"0 0",transform:`translate(${camera.x*.45}px,${camera.y*.45}px) scale(${1+(camera.zoom-1)*.45})`}}>
          <Layers layers={stage.scenery} time={clock}/>
        </svg>}
        <div className="stage-world" style={camera?{transform:`translate(${camera.x}px,${camera.y}px) scale(${camera.zoom})`}:undefined}>
        <svg width={layout.w} height={layout.h} aria-hidden="true">
          {design && <StageArt look={design.name} w={layout.w} h={layout.h} time={water?clock:1} points={layout.points} hasSun={design.hasSun}/>}
          {inactive.map(({d,completed,end,angle},i)=><g key={i}>
            <path d={d} fill="none" stroke={completed?accent:ink} strokeOpacity={completed?.5:.18}
              strokeWidth={completed?2:1} strokeDasharray={completed?undefined:"3 6"}/>
            {completed && <path d="M-8 -4L1 0L-8 4Z" transform={`translate(${end.x} ${end.y}) rotate(${angle})`} fill={accent} opacity=".6"/>}
          </g>)}
          {routes.map(({index:i,d,at,end,angle,color},j)=>{
            const t=ease(sample.transfers[i]);
            const flowing=t>0 && t<1;
            const point=at(t);
            const cargo=cue.routes?.[i].cargo;
            return <g key={j} opacity={move} color={color??accent}>
              {water && <path d={d} stroke="white" strokeOpacity=".85" strokeWidth="6" fill="none"/>}
              {!cargo && <><path d={d} fill="none" stroke={ink} strokeOpacity=".28" strokeDasharray="3 6"/>
              <path d={d} fill="none" pathLength="1" strokeDasharray="1" strokeDashoffset={1-t}
                stroke="currentColor" strokeWidth="2.3" opacity={flowing?1:.55}/>
              <path d="M-9 -5L1 0L-9 5Z" transform={`translate(${end.x} ${end.y}) rotate(${angle})`} fill={t>0?"currentColor":ink} opacity={t>0?1:.3}/></>}
              {flowing && (design || stage.cinema && !cargo) && [1,2,3].map(n=>{
                const trail=at(Math.max(0,t-.035*n));
                return <circle key={n} cx={trail.x} cy={trail.y} r={6-n} fill="currentColor" opacity={1-n*.22}/>;
              })}
              {t>0 && t<1 && <g className="courier" transform={`translate(${point.x} ${point.y})`}>
                {cargo?<svg x="-23" y="-23" width="46" height="46" viewBox={cargoBoxes?.[i]} data-cargo="">
                  <Layers layers={cargo} time={t}/>
                </svg>:water && stage.actors.some(a=>a.id===routes[j].from && waterRole(a)==="sun")?
                  <circle r="9" fill="#ffbd3d" stroke="#fff" strokeWidth="2"/>:
                  water?<path d="M0-14Q-19 10 0 11Q19 10 0-14Z" fill="#0d83c6" stroke="white" strokeWidth="2"/>:<>
                <circle r="14" fill="currentColor" opacity=".2"/><circle r="5.5" fill="currentColor" stroke={background} strokeWidth="2"/>
                </>}
              </g>}
            </g>;
          })}
        </svg>
        {routes.map(({label,tag,index:i})=>label && tag &&
          <span key={i} data-route={i} className="route-label" style={{left:tag.x,top:tag.y,width:tag.width,
            visibility:!arrived || relocated.includes(i)?"hidden":"visible",opacity:sample.transfers[i]>0?1:.6}}>{label}</span>)}
        {stage.actors.map((actor,i)=>{
          const point=layout.points.get(actor.id);
          if(!point) return null;
          const old=index>0?previous.points.get(actor.id):undefined;
            const x=point.x+(1-travel)*((old?.x??point.x)-point.x);
            const y=point.y+(1-travel)*((old?.y??point.y)-point.y);
            const size=layout.size+(1-travel)*((old?previous.size:layout.size*.65)-layout.size);
            const opacity=cut?(old?Math.abs(2*move-1):Math.max(0,2*move-1)):old?1:move;
          const region="cue-"+index+"-"+actor.id;
          const hues=design?.tones??palette;
          const color=actor.color??hues[i%hues.length];
          const state=cue.states?.find(s=>s.id===actor.id);
          const former=prior?.states?.find(s=>s.id===actor.id);
          const transition=old && former?.activity!==state?.activity && !arrived;
          const lit=actor.id===cue.focus || active.some(r=>r.to===actor.id || r.from===actor.id);
          // Pulse inside the hit area on departure and arrival. A paused or
          // reduced-motion clock freezes both ends of the transfer together.
          const impact=active.reduce((strength,r)=>{
            const phase=r.from===actor.id?sample.transfers[r.index]:r.to===actor.id?1-sample.transfers[r.index]:1;
            return Math.max(strength,phase<.33?Math.sin(phase/.33*Math.PI):0);
          },0);
          const replacement=cue.changes?.find(c=>c.id===actor.id);
          const blend=replacement?arrival(cue,actor.id,sample.transfers,sample.motion.level):0;
          const shape=actor.shape??(actor.layers?"plain":"orb");
            const paint={left:x,top:y,width:size,height:size,opacity,pointerEvents:opacity<.5?"none":undefined,"--tone":color,"--text":foreground(color),
            "--cell":(layout.cell-8)+"px","--label-size":actor.label.length>19?"13px":undefined,
            fontSize:Math.min(56,size*1.35/Math.max(3,actor.glyph?.length??1))} as CSSProperties;
          return <button type="button" key={actor.id} style={paint} aria-label={state?actor.label+" · "+state.value:actor.label} data-activity={state?.activity} className="stage-actor" data-region={region}
            data-lit={lit} aria-current={selected===region || undefined} disabled={!interactive}
            onPointerDown={hold} onClick={hold}>
            <span className="actor-art" data-shape={shape} style={(design || stage.cinema) && impact?{transform:`scale(${1-impact*.10})`}:undefined}>
              {stage.cinema?<>{blend<1 && <span className="assembly-layer" style={{opacity:1-blend}}>
                <Art actor={artworkAt(stage,actor,index-1)} time={old?Math.abs(2*sample.motion.level-1):sample.motion.level}/>
              </span>}
              {replacement && <span className="assembly-layer" data-replacement="" style={{opacity:blend}}>
                <Art actor={{...actor,layers:replacement.layers}} time={blend}/>
              </span>}</>:water && waterMark(actor)?
                <WaterMark actor={actor} time={clock}/>:
              stage.structure?<>{transition && <span className="assembly-layer" style={{opacity:1-move}}>
                <Assembly actor={actor} state={former} motion={sample.motion} tone={color}/>
              </span>}
              <span className="assembly-layer" style={{opacity:transition?move:1}}>
                <Assembly actor={actor} state={state} motion={sample.motion} tone={color}/>
              </span></>:
                <Art actor={actor} time={old && actor.id!==cue.focus ? 1 : sample.art}/>}
            </span>
            <span className="actor-name">{actor.label}{state && <span className="actor-state" style={{opacity:transition?move:1}}>{state.value}</span>}</span>
          </button>;
        })}
        </div>
      </div>}
    </div>
    <div className="stage-description" aria-live={interactive?"polite":"off"}>
      {current && !stage.structure && !stage.cinema && <small>{[current.from,current.to].map(id=>stage.actors.find(a=>a.id===id)?.label).join(" → ")}{current.label && " · "+current.label}</small>}
      <div data-region={"cue-"+index} onClick={hold}>{cue.caption}</div>
      {arrived && routes.map(r=>r.label && (!r.tag || relocated.includes(r.index)) &&
        (stage.structure || stage.cinema || r!==current) && <small className="route-note" key={r.index}>
          {stage.actors.find(a=>a.id===r.from)?.label} → {stage.actors.find(a=>a.id===r.to)?.label} · {r.label}
        </small>)}
    </div>
    {interactive && <div className="stage-controls" onClick={e=>e.stopPropagation()} onPointerUp={e=>e.stopPropagation()}>
      <button aria-label="Previous cue" disabled={!index} onClick={()=>stepTo(index-1)}>‹</button>
      <button className="stage-play" onClick={toggle}>{running?"Pause":finished?"Replay":"Play"}</button>
      <button aria-label="Next cue" disabled={last} onClick={()=>stepTo(index+1)}>›</button>
      <div className="cue-list">{stage.cues.map((c,i)=><button key={i} title={c.caption} aria-label={"Cue "+(i+1)}
        aria-current={i===index || undefined} onClick={()=>stepTo(i)}><i style={{width:(i===index?progress:i<index?1:0)*100+"%"}}/></button>)}</div>
      <button aria-pressed={voice} onClick={()=>{
        setError("");
        if(!voice){
          dispatch({kind:"mute"});
          setSpoken(false);
          if(!running && !last)setPositioned(true);
        }
        setVoice(!voice);
      }}>Voice {voice?"on":"off"}</button>
    </div>}
    {error && <div role="status">{error}</div>}
  </div>;
}
