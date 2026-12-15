import {useMemo,useState,type CSSProperties,type ReactNode} from "react";
import {partTree,assemblyRegions,type Figure,type Member} from "@ls/catalog";
import {samplePart} from "@ls/choreography";
import {MotionControls,useMechanism} from "./MechanismPlayer";
import "./figure.css";

export function GeneratedFigure({nodeId,figure,focus,interactive,selected}:{
  nodeId?:string;figure:Figure;focus:boolean;interactive:boolean;selected?:string;
}){
  const [hover,setHover]=useState<string>();
  const parts:Member[]=figure.design.parts;
  const tree=useMemo(()=>partTree(parts),[parts]);
  const labels=useMemo(()=>assemblyRegions(figure,"focus").slice(1).map(r=>r.text.split("\n")[0]),[figure]);
  const player=useMechanism();
  const track=player?.plan.objects.find(t=>t.id===nodeId);
  const time=player?.time??0;
  const active=hover??selected;
  const inspect=(id:string)=>interactive && focus?{
    onPointerEnter:()=>setHover(id),onPointerLeave:()=>setHover(undefined),
    onFocus:()=>setHover(id),onBlur:()=>setHover(undefined)
  }:{};
  const paint=(i:number)=>({"--part":"var(--part-"+(i%6)+")"} as CSSProperties);
  function draw(nodes:typeof tree):ReactNode{
    return nodes.map(({part,children})=>{
      const region="part-"+part.id;
      const channel=track?.parts.find(t=>t.id===part.id);
      const pose=channel && samplePart(channel,time);
      const style=paint(parts.indexOf(part));
      if(pose?.glow)style.filter="drop-shadow(0 0 "+(pose.glow*4)+"px var(--part))";
      if(pose?.flow){style.strokeDasharray=".1 .05";style.strokeDashoffset=pose.flow;}
      return <g key={part.id} data-member={part.id} data-motion={channel?.motion} data-active={pose?.active}
        transform={pose && pose.transform!=="none"?pose.transform:undefined}>
        <path data-region={focus?region:undefined} data-highlight={active===region}
          {...inspect(region)} d={part.path} pathLength={1} style={style}/>
        {draw(children)}
      </g>;
    });
  }
  const drawing=<svg viewBox={track?.viewBox??(figure.design.version===2?"-10 -10 120 120":"-3 -3 106 106")} className="figure-art" aria-hidden="true"
    onPointerDown={()=>player?.pause()}>
    {draw(tree)}
  </svg>;
  // A wall may leave no visible corridor. Hand off emphasis at the two
  // endpoints in sequence without drawing through an intervening target.
  const handoff=player?.plan.links.some(link=>!link.route && time>=link.start && time<link.end &&
    nodeId===(time<(link.start+link.end)/2?link.from:link.to));
  const activeObject=!!track && (handoff || time>=track.start && time<track.end);
  if(!focus)return <span className="part-figure thumbnail" data-region="title" data-acting={activeObject}>
    {drawing}<span>{figure.title}</span>
  </span>;
  return <section className="part-figure" data-design={figure.designHash} data-acting={activeObject}>
    <h2 data-region="title">{figure.title}</h2>
    <div className="figure-body">
      <div className="figure-canvas">{drawing}</div>
      <div className="figure-key" role="group" aria-label="Illustrated parts">
        {parts.map(({id,after,motion},i)=>{
          const label=labels[i];
          const region="part-"+id;
          const value=figure.values[i].detail;
          return <button type="button" key={id} data-region={region} style={paint(i)}
            disabled={!interactive} aria-label={label+" · "+value+(motion?" · "+motion:"")+
              (after?" after "+parts.find(p=>p.id===after)?.label:"")} aria-current={selected===region||undefined}
            onClick={()=>player?.pause()} data-highlight={active===region} {...inspect(region)}>
            <strong>{label}</strong>{"\n"}<span>{value}</span>
          </button>;
        })}
      </div>
    </div>
    {interactive && track && <MotionControls/>}
  </section>;
}
