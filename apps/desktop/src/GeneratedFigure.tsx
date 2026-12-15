import {useState,type CSSProperties} from "react";
import type {Figure} from "@ls/catalog";
import "./figure.css";

export function GeneratedFigure({figure,focus,interactive,selected}:{
  figure:Figure;focus:boolean;interactive:boolean;selected?:string;
}){
  const [hover,setHover]=useState<string>();
  const parts=figure.design.parts;
  const active=hover??selected;
  const inspect=(id:string)=>interactive && focus?{
    onPointerEnter:()=>setHover(id),onPointerLeave:()=>setHover(undefined),
    onFocus:()=>setHover(id),onBlur:()=>setHover(undefined)
  }:{};
  const paint=(i:number)=>({"--part":"var(--part-"+(i%6)+")"} as CSSProperties);
  const drawing=<svg viewBox="-3 -3 106 106" className="figure-art" aria-hidden="true">
    {parts.map(({id,path},i)=>{
      const region="part-"+id;
      return <path key={id} data-region={focus?region:undefined} data-highlight={active===region}
        {...inspect(region)} d={path} pathLength={1} style={paint(i)}/>;
    })}
  </svg>;
  if(!focus)return <span className="part-figure thumbnail" data-region="title">
    {drawing}<span>{figure.title}</span>
  </span>;
  return <section className="part-figure" data-design={figure.designHash}>
    <h2 data-region="title">{figure.title}</h2>
    <div className="figure-body">
      <div className="figure-canvas">{drawing}</div>
      <div className="figure-key" role="group" aria-label="Illustrated parts">
        {parts.map(({id,label},i)=>{
          const region="part-"+id;
          const value=figure.values[i].detail;
          return <button type="button" key={id} data-region={region} style={paint(i)}
            disabled={!interactive} aria-label={label+" · "+value} aria-current={selected===region||undefined}
            data-highlight={active===region} {...inspect(region)}>
            <strong>{label}</strong>{"\n"}<span>{value}</span>
          </button>;
        })}
      </div>
    </div>
  </section>;
}
