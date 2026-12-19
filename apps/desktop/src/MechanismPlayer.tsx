import {createContext,useContext,type ReactNode} from "react";
import {sampleSignal,type Mechanism} from "@ls/choreography";
import {useCinema} from "./StageGroup";

type Transport={
  plan:Mechanism; time:number; pause:()=>void;
};
const Context=createContext<Transport|undefined>(undefined);
export const useMechanism=()=>useContext(Context);

export function MechanismPlayer({plan,ready,reduced,history,children}:{
  plan?:Mechanism;ready:boolean;reduced:boolean;history:boolean;children:ReactNode
}){
  const enabled=!!plan && !history && !reduced;
  const clock=useCinema();
  const time=(clock?.fraction??0)*(plan?.duration??0);
  const value=enabled && clock?{plan,time,pause:clock.pause}:undefined;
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
