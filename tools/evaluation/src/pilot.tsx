import {createRoot} from "react-dom/client";
import {useState,useRef,useLayoutEffect} from "react";
import {decision,duration,protocol,schedule,stimulus,stop,tasks,type RecordSet,type Trial} from "./interruption.ts";
import "./pilot.css";

type Actor={id:string;label:string};
type Route={from:string;to:string};
type Pair={title:string;actors:Actor[];cues:{routes:Route[]}[]}[];
declare const STIMULI:Pair[];
type Phase="start"|"learn"|"approach"|"interrupt"|"resume"|"branch"|"predict"|"track"|"rate"|"recall"|"done";
declare const TRACE:{start:number;duration:number};
const transfer=(p:number)=>Math.min(1,Math.max(0,(p*duration-TRACE.start)/TRACE.duration));

function Board({cast,route,progress,choose,side}:{cast:Actor[];route?:Route;progress:number;choose?:(id:string)=>void;side:string}){
  const point=(id:string)=>{
    const i=cast.findIndex(a=>a.id===id);
    return [100+(i%3)*200,i<3?56:204];
  };
  const [x,sy]=point(route?.from??cast[0].id),[u,dy]=point(route?.to??cast[0].id);
  const y=sy<130?96:164,v=dy<130?96:164;
  const t=transfer(progress);
  // A dogleg between rows keeps transfers clear of the other stations.
  const path="M"+x+" "+y+" V130 H"+u+" V"+v;
  const d=t*(68+Math.abs(u-x)),sign=y<130?1:-1;
  const px=x+Math.sign(u-x)*Math.max(0,Math.min(Math.abs(u-x),d-34));
  const py=d<34?y+sign*d:130+(v<130?-1:1)*Math.max(0,d-34-Math.abs(u-x));
  return <section className="board" aria-label={side}>
    <h3>{side}</h3><div className="grid">
      <svg viewBox="0 0 600 260" aria-hidden="true">
        {route && <><path d={path} fill="none" stroke="currentColor" strokeWidth="4" opacity=".28"/>
          <path d={path} pathLength="1" strokeDasharray={t+" 1"} fill="none" stroke="currentColor" strokeWidth="5"/>
          <circle cx={px} cy={py} r="11" fill="currentColor" stroke="white" strokeWidth="4"/></>}
      </svg>
      {cast.map(a=>{
        const [x,y]=point(a.id);
        const props={className:"station"+(a.id===route?.to && t===1?" filled":a.id===route?.from?" source":""),
          style:{left:x/6+"%",top:y/2.6+"%"}};
        return choose?<button key={a.id} {...props} onClick={()=>choose(a.id)}>{a.label}</button>:
          <span key={a.id} {...props}>{a.label}</span>;
      })}
    </div>
    {route && <div className="line">{cast.find(a=>a.id===route.from)?.label} → {cast.find(a=>a.id===route.to)?.label}</div>}
  </section>;
}

function Pilot(){
  const [slot,setSlot]=useState(0),[phase,setPhase]=useState<Phase>("start"),[i,index]=useState(0);
  const [reduced,setReduced]=useState(()=>matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [p,setP]=useState(0),[paused,pause]=useState(false);
  const [receipt,setReceipt]=useState("");
  const start=useRef(0),rows=useRef<Trial[]>([]),recallFrom=useRef<number[]>([]);
  const title=useRef<HTMLHeadingElement>(null);
  const {mode,task}=schedule(slot)[i],spec=stimulus(task),pair=STIMULI[task],name=tasks[task][0];
  const visible=phase==="approach" || phase==="resume" || phase==="branch";
  const changed=phase==="branch" || phase==="track";
  const replaced=changed && mode==="replace";
  const row=()=>rows.current[i];
  const next=(s:Phase)=>{setPhase(s);setP(s==="resume"?stop:0);pause(false);};
  const elapsed=()=>Math.round(performance.now()-start.current);
  const answer=(id:string)=>({id,ms:elapsed()});
  useLayoutEffect(()=>{
    start.current=performance.now();
    title.current?.focus();
    if(phase==="branch")row().firstMotionMs=null;
  },[phase,i]);
  useLayoutEffect(()=>{
    function hide(){
      if(!document.hidden || !rows.current[i] || phase==="done")return;
      row().hidden=true;
      if(visible)pause(true);
    }
    document.addEventListener("visibilitychange",hide);
    return ()=>document.removeEventListener("visibilitychange",hide);
  },[phase,i]);
  useLayoutEffect(()=>{
    if(!visible || paused)return;
    let frame=0,last=performance.now(),cursor=p;
    const end=phase==="approach"?stop:1;
    function tick(now:number){
      cursor=Math.min(end,cursor+Math.min(100,Math.max(0,now-last))/duration);
      last=now;
      setP(cursor);
      if(phase==="branch" && !reduced && mode==="motion" && row().firstMotionMs===null &&
          transfer(cursor)>0)row().firstMotionMs=elapsed();
      if(cursor<end){frame=requestAnimationFrame(tick);return;}
      if(phase==="approach")next("interrupt");
      if(phase==="resume")next("branch");
      if(phase==="branch"){row().exposureMs=elapsed();next("predict");}
    }
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[phase,paused]);
  function reset(){
    setReceipt("");rows.current=[];recallFrom.current=[];index(0);next("start");
  }
  function save(){
    const record:RecordSet={slot,protocol,reduced,trials:rows.current};
    const url=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:"application/json"}));
    const a=document.createElement("a");
    const code=receipt || crypto.randomUUID();
    setReceipt(code);
    a.download="dyui-pilot-"+code+".json";a.href=url;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),3000);
  }
  const prompt=phase==="predict"?"Where will B go next under the rule?":
    phase==="track"?"Select the station B was approaching before the interruption.":
    phase==="rate"?"How easy was it to follow the change?":
    phase==="recall"?"Which station did B reach immediately after the split?":"";
  const options=phase==="predict"?spec.options:phase==="recall"?spec.recall:[];
  const t=phase==="branch"?decision(mode,reduced,p):reduced?1:p;
  return <main data-phase={phase}>
    <header><b>DyUI  /  Continuity pilot</b>
      {phase!=="start" && phase!=="done" && <><span>{phase==="recall"?"Recall":"Trial"} {i+1} of {tasks.length}</span>
        <button className="quiet" onClick={reset}>Withdraw and clear</button></>}</header>
    <h1 ref={title} tabIndex={-1}>{phase==="start"?"Following a change":phase==="done"?"Session complete":name}</h1>
    {phase==="start" && <div className="intro">
      <p>Compare two versions of a fictional process. Both start together. After a pause, B takes a different path. Remember the routing rule, watch B and identify the station you were following.</p>
      <p>Taking part is optional. Read the study information and consent form first. Ask any questions before you begin. There are six trials and a memory check. Each answer is needed to continue. You may stop at any time.</p>
      <p>This page keeps your sequence, answers, ratings, timings, motion setting and a flag for pauses or leaving the page in memory. It sends nothing online. You decide whether to save a file at the end. Clearing the session does not delete downloaded files.</p>
      <label>Assigned sequence <select value={slot} onChange={e=>setSlot(+e.target.value)}>
        {Array.from({length:36},(_,n)=><option key={n}>{n}</option>)}</select></label>
      <label><input type="checkbox" checked={reduced} onChange={e=>setReduced(e.target.checked)}/> Reduce motion</label>
      <button onClick={()=>next("learn")}>I agree · Begin</button>
    </div>}
    {phase==="learn" && <div className="intro"><p>Remember the last routing rule. If the token reaches the station on the left of an arrow, it must go next to the station on its right.</p>
      <div className="rule">{spec.rule}</div>
      <button onClick={()=>{
        rows.current[i]={task,mode,hidden:false} as Trial;
        next("approach");
      }}>Start this trial</button></div>}
    {phase==="interrupt" && <div className="intro">
      <p>Interruption · A stays on its original route. What if B takes the other branch? Follow B and predict its final stop using the rule you learned.</p>
      <button onClick={()=>{row().interruptionMs=elapsed();next("resume");}}>Resume both paths</button></div>}
    <div className="pair" hidden={!visible} key={replaced?"new":"retained"}>
      {pair.map((scene,j)=><Board key={j} cast={spec.grid(replaced)} side={j?"B · What if":"A · Reference"}
        route={scene.cues[phase==="branch"?1:0].routes[0]} progress={t}/>)}
    </div>
    {visible && <button className="quiet" onClick={()=>{row().hidden=true;pause(!paused);}}>{paused?"Resume":"Pause"}</button>}
    {prompt && <h2>{prompt}</h2>}
    {!!options.length && <div className="choices">{options.map(o=><button key={o.id} onClick={()=>{
      if(phase==="predict"){row().prediction=answer(o.id);next("track");}
      else{
        row().recall=answer(o.id);
        row().delayMs=Math.round(start.current-recallFrom.current[i]);
        if(i+1===tasks.length)next("done");else index(i+1);
      }
    }}>{o.label}</button>)}</div>}
    {phase==="track" && <Board side="B · What if" cast={spec.grid(replaced)} progress={0}
      choose={id=>{row().tracking=answer(id);recallFrom.current[i]=performance.now();next("rate");}}/>}
    {phase==="rate" && <div className="choices">{[1,2,3,4,5].map(n=><button key={n} onClick={()=>{
      row().ease=n;
      if(i+1===tasks.length){index(0);next("recall");}
      else{index(i+1);next("learn");}
    }}>{n===1?"1 · Hard":n===5?"5 · Easy":n}</button>)}</div>}
    {phase==="done" && <div className="intro"><p>Your answers are in memory. To share them, save one response file and give it to the researcher as described in the consent form. Otherwise, clear the session. Closing this window discards unsaved answers.</p>
      {receipt && <div role="status"><p>Keep this private receipt code for questions about your file.</p>
        <p><code>{receipt}</code></p>
        <p>Check that the download finished. Exporting again creates a copy. Clearing here does not remove a saved file.</p></div>}
      <button onClick={save}>Export responses</button> <button className="quiet" onClick={reset}>Clear session</button></div>}
  </main>;
}
createRoot(document.getElementById("pilot")!).render(<Pilot/>);
