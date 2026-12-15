import {createContext,useContext,useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {sampleSignal,type Mechanism} from "@ls/choreography";
import {useStageClock,useStageControls} from "./StageGroup";

type Transport={
  plan:Mechanism; time:number; running:boolean; pause:()=>void; toggle:()=>void; seek:(time:number)=>void;
};
const Context=createContext<Transport|undefined>(undefined);
export const useMechanism=()=>useContext(Context);

export function MechanismPlayer({plan,ready,reduced,history,children}:{
  plan?:Mechanism;ready:boolean;reduced:boolean;history:boolean;children:ReactNode
}){
  const enabled=!!plan && !history && !reduced;
  const key=enabled?plan.key:"";
  const [time,setTime]=useState(0);
  const [running,setRunning]=useState(false);
  const position=useRef(0);
  const duration=plan?.duration??1;
  const seek=(t:number)=>{
    position.current=Math.max(0,Math.min(duration,t));
    setTime(position.current);
  };
  useLayoutEffect(()=>{
    if(!enabled){setRunning(false);return;}
    let saved:number|undefined;
    const storage="dyui.motion."+key;
    try{
      const value=localStorage.getItem(storage);
      if(value!==null && Number.isFinite(Number(value)))saved=Number(value);
    }catch{ /* Playback remains usable when local storage is unavailable. */ }
    seek(saved??0);
    setRunning(saved===undefined && !document.hidden);
    function save(){
      try{localStorage.setItem(storage,String(position.current));}catch{ /* Optional checkpoint. */ }
    }
    function hide(){if(document.hidden){setRunning(false);save();}}
    const check=window.setInterval(save,1500);
    document.addEventListener("visibilitychange",hide);
    window.addEventListener("pagehide",save);
    return ()=>{
      clearInterval(check);
      save();
      document.removeEventListener("visibilitychange",hide);
      window.removeEventListener("pagehide",save);
    };
  },[key,enabled]);
  const dispatch=useStageControls(enabled,action=>{
    if(action.kind==="pause")setRunning(false);
    if(action.kind==="play" || action.kind==="replay"){
      if(position.current>=duration || action.kind==="replay")seek(0);
      setRunning(true);
    }
  });
  useStageClock(enabled && ready && running,0,{
    duration,
    advance(delta){seek(position.current+delta*duration);return position.current>=duration;},
    finish(){setRunning(false);}
  });
  const pause=()=>dispatch({kind:"pause"});
  const value=enabled?{plan,time,running,pause,
    toggle:()=>dispatch({kind:running?"pause":time>=duration?"replay":"play"}),
    seek:(t:number)=>{pause();seek(t);}
  }:undefined;
  return <Context.Provider value={value}>
    {plan && ready && <svg className="motion-signals" aria-hidden="true">
      {plan.links.map(edge=>{
        const t=enabled?Math.min(1,Math.max(0,(time-edge.start)/(edge.end-edge.start))):1;
        if(!edge.route)return null;
        const {points,radius,length,source,target}=edge.route;
        const {x,y}=sampleSignal(edge.route,t);
        const end=points[points.length-1];
        const angle=Math.atan2(target.y-end.y,target.x-end.x)*180/Math.PI;
        const size=Math.min(1,radius/8);
        const line=points.map(p=>p.x+","+p.y).join(" ");
        return <g key={edge.to} data-transfer={edge.to} data-progress={t}>
          <line x1={source.x} y1={source.y} x2={points[0].x} y2={points[0].y} opacity={t>0?1:.35}/>
          <polyline fill="none" points={line} strokeDasharray="4 5" opacity=".35"/>
          <polyline fill="none" points={line} strokeDasharray={length} strokeDashoffset={length*(1-t)} opacity={t===1 ? .55 : 1}/>
          <line x1={end.x} y1={end.y} x2={target.x} y2={target.y}/>
          <path d="M-8 -4 L0 0 L-8 4" fill="none" transform={`translate(${target.x} ${target.y}) rotate(${angle}) scale(${size})`}/>
          {t>0 && t<1 && <g transform={`translate(${x} ${y})`}><circle r={radius} opacity=".25"/><circle r={radius*.45}/></g>}
        </g>;
      })}
    </svg>}
    {children}
  </Context.Provider>;
}

export function MotionControls(){
  const player=useMechanism();
  if(!player)return null;
  return <div className="part-controls" onPointerUp={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}
    onKeyDown={e=>e.stopPropagation()} onKeyUp={e=>e.stopPropagation()}>
    <button type="button" onClick={player.toggle}>{player.running?"Pause":player.time>=player.plan.duration?"Replay":"Resume"}</button>
    <input type="range" aria-label="Illustration time" min={0} max={player.plan.duration} step={1}
      value={Math.round(player.time)} onChange={e=>player.seek(e.currentTarget.valueAsNumber)}
      aria-valuetext={(player.time/1000).toFixed(1)+" seconds"}/>
    <span>{(player.time/1000).toFixed(1)} / {(player.plan.duration/1000).toFixed(1)} s</span>
  </div>;
}
