import {memo, type CSSProperties} from "react";
import {pictures} from "./StoryVisual";
import {inferredSymbol} from "./stageDesign";
import type {Stage} from "@ls/catalog";
import type {sampleCue} from "@ls/choreography";

type Actor=Stage["actors"][number];
type State=NonNullable<Stage["cues"][number]["states"]>[number];

// Each semantic part is painted by the host at the same time sample.
// Only a fixed vocabulary crosses the boundary. No markup or styles are evaluated.
export const Assembly=memo(function Assembly({actor,state,motion,tone}:{
  actor:Actor;state?:State;motion:ReturnType<typeof sampleCue>["motion"];tone:string;
}){
  const stopped=state?.activity==="blocked" || state?.activity==="idle";
  const turn=stopped?0:motion.angle;
  const fill=state?.activity==="falling"?1-motion.level:state?.activity==="rising"?motion.level:.5;
  const color=stopped?"#778395":tone;
  const symbol=/^(?:smartphone|mobile phone|phone)$/i.test(actor.label)?"phone":
    actor.glyph?.startsWith("@")?actor.glyph.slice(1):inferredSymbol(actor);
  const picture=Object.hasOwn(pictures,symbol)?pictures[symbol as keyof typeof pictures]:undefined;
  const glyph=symbol?undefined:actor.glyph;
  const parts=actor.parts??(picture?[]:glyph?["ring"]:["plate"]);
  const live=state?.activity==="active";
  return <svg viewBox="-55 -55 110 110" aria-hidden="true" fill="none" stroke={color}
    strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    {live && <circle r={42+motion.wave*8} opacity={.48*(1-motion.wave)} strokeWidth="4"/>}
    {parts.map(part=>{
      switch(part){
        case "core":return <g key={part}><circle r="29" fill={color} fillOpacity=".18"/><circle r="20" fill={color} fillOpacity=".55"/></g>;
        case "plate":return <rect key={part} x="-36" y="-29" width="72" height="58" rx="10" fill={color} fillOpacity=".24"/>;
        case "ring":return <g key={part}><circle r="40" opacity=".36"/><circle r="40" strokeWidth="5" strokeDasharray="59 25" transform={"rotate("+turn+")"}/></g>;
        case "orbit":return <g key={part} transform="rotate(-30)"><ellipse rx="49" ry="20" opacity=".6"/>
          <circle r="6" fill={color} cx={49*Math.cos(turn*Math.PI/180)} cy={20*Math.sin(turn*Math.PI/180)}/></g>;
        case "blades":return <g key={part} transform={"rotate("+turn+")"} fill={color}>
          {[0,120,240].map(angle=><path key={angle} transform={"rotate("+angle+")"} d="M0 0 Q-20 -25 4 -45 Q18 -22 0 0Z"/>)}
          <circle r="7" fill="var(--paper)"/></g>;
        case "rays":return <g key={part} opacity={stopped ? .12 : 1}>
          {Array.from({length:12},(_,i)=><path key={i} transform={"rotate("+30*i+")"} d={"M0 -36 V-"+(45+5*motion.wave)}/>)}</g>;
        case "stack":return <g key={part}>{[16,0,-16].map((y,i)=>
          <path key={i} transform={"translate(0 "+(y-4*i*motion.level)+")"} d="M-35 0L0 -15 35 0 0 15Z" fill="var(--paper)" strokeWidth="4"/>)}</g>;
        case "vessel":return <g key={part}><rect x="-25" y="-36" width="50" height="72" rx="8"/>
          <rect x="-20" y={27-53*fill} width="40" height={4+53*fill} rx="4" fill={color} fillOpacity=".7"/>
          <path d="M14 -16h10M14 0h10M14 16h10"/></g>;
        case "filament":return <g key={part}>
          <path d="M-12 18C-12 7 -26 5 -26 -13A26 26 0 1 1 26 -13C26 5 12 7 12 18Z" fill={color} fillOpacity={stopped ? .06 : .48}/>
          <path d="M-11 25H11M-8 32H8M-4 38H4M-5 17L-10 -9L0 -1L10 -9L5 17"/></g>;
        case "signal":return <g key={part}>{[13,25,38].map((r,i)=>
          <path key={r} d={`M${-r} 6a${r*1.25} ${r*1.25} 0 0 1 ${r*2} 0`} transform={`translate(0 ${12-i*9})`}
            strokeWidth="5" opacity={stopped ? .25 : .4+.6*Math.sin(motion.wave*Math.PI-i)**2}/>)}</g>;
        case "wave":return <path key={part} d="M-41 0H-21L-10 -24L5 24L15 0H41" strokeWidth="5" pathLength="1" strokeDasharray=".8 .2" strokeDashoffset={-turn/360}/>;
      }
    })}
    {picture && <g className="assembly-picture" data-symbol={symbol} stroke="var(--art-ink,var(--ink))" strokeWidth="3"
      transform={`translate(0 ${stopped?0:state?.activity==="rising"?5-10*motion.level:state?.activity==="falling"?10*motion.level-5:0}) scale(${actor.parts?.length ? .78 : 1}) translate(-50 -50)`}
      opacity={stopped ? .5 : 1} style={{"--reveal":stopped?1:motion.level} as CSSProperties}>{picture}</g>}
    {!picture && (glyph || !actor.parts) && <text x="0" y="1" fill="var(--ink)" stroke="var(--paper)" strokeWidth="3"
      paintOrder="stroke" dominantBaseline="central" textAnchor="middle" fontWeight="700"
      fontSize={Math.min(30,76/Math.max(1,Array.from(glyph??"").length))}>{glyph??Array.from(actor.label)[0]}</text>}
    {state?.activity==="blocked" && <path d="M-28 -28L28 28M-28 28L28 -28" stroke="#e36459" strokeWidth="6"/>}
  </svg>;
});
