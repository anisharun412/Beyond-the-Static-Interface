import { useId, useState, useSyncExternalStore, type CSSProperties } from "react";
import { motion } from "motion/react";
import { isGroup, partText, valueAt, type Composition, type Layer, type Part } from "@ls/catalog";
import { viewTransition } from "@ls/choreography";
import "./composition.css";

const preference = matchMedia("(prefers-reduced-motion: reduce)");
function subscribe(change: () => void) {
  preference.addEventListener("change", change);
  return () => preference.removeEventListener("change", change);
}

function channels(hex:string) {
  const full = hex.length === 4 ? hex.slice(1).split("").map(c => c+c).join("") : hex.slice(1);
  return [0,2,4].map(i => parseInt(full.slice(i,i+2),16));
}
function tint(base:string, accent:string) {
  const rgb = channels(accent);
  return "#" + channels(base).map((n,i) => Math.round(n*.88+rgb[i]*.12).toString(16).padStart(2,"0")).join("");
}
function luminance(background:string) {
  const [r,g,b] = channels(background).map(n => n/255 <= .04045 ? n/255/12.92 : ((n/255+.055)/1.055)**2.4);
  return .2126*r + .7152*g + .0722*b;
}
function ink(background:string) {
  return luminance(background) > .179 ? "#000" : "#fff";
}
function indicator(surface:string,accent:string) {
  const ratio = (luminance(surface)+.05)/(luminance(accent)+.05);
  return Math.max(ratio,1/ratio) >= 3 ? accent : ink(surface);
}

function Artwork({layers,view,reduced}:{layers:Layer[];view:number;reduced:boolean}) {
  const prefix = useId();
  return <svg viewBox="0 0 100 100" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {layers.map((l,i) => {
      const gradient = prefix+"-"+i;
      const [x,y,rotate,scale,opacity] = l.poses?.[view] ?? [0,0,0,100,100];
      const geometry=l.circle ? <circle pathLength="1" cx={l.circle[0]} cy={l.circle[1]} r={l.circle[2]}/>
        : <path pathLength="1" d={l.path}/>;
      return <g key={i} data-layer="" stroke={l.stroke} strokeWidth={l.width ?? 1.5}
        strokeDasharray={l.draw ? "1 1" : undefined} fill={l.fadeTo ? "url(#"+gradient+")" : l.fill ?? "none"}>
        {l.fadeTo && <defs><linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor={l.fill}/><stop offset="1" stopColor={l.fadeTo}/>
        </linearGradient></defs>}
        {reduced ? <g opacity={opacity/100} style={{transformOrigin:"center",transformBox:"fill-box",
          transform:"translate("+x+"px,"+y+"px) scale("+scale/100+") rotate("+rotate+"deg)"}}>{geometry}</g>
          : <motion.g initial={false} animate={{x,y,rotate,scale:scale/100,opacity:opacity/100}}
            transition={viewTransition(false,1)}>{geometry}</motion.g>}
      </g>;
    })}
  </svg>;
}

export function CompositionView({scene,selected,interactive,storageKey}:{
  scene:Composition; selected?:string; interactive:boolean; storageKey?:string;
}) {
  const reduced = useSyncExternalStore(subscribe, () => preference.matches) || !interactive;
  const [view,setView] = useState(() => {
    if (storageKey && scene.views) {
      try {
        const saved = Number(localStorage.getItem(storageKey));
        if (Number.isInteger(saved) && saved >= 0 && saved < scene.views.length) return saved;
      } catch { /* The scene also works without storage. */ }
    }
    return 0;
  });
  const [changed,setChanged] = useState(false);
  function choose(i:number) {
    setChanged(true);
    setView(i);
    if (interactive && storageKey) {
      try { localStorage.setItem(storageKey,String(i)); } catch { /* Keep the current choice in memory. */ }
    }
  }
  const background = scene.background ?? "#faf9f5";
  const accent = scene.accent ?? "#137864";
  function render(p:Part, base:string, inherited:string) {
    const color = p.accent ?? inherited;
    const surface = p.surface === "solid" ? color : p.surface === "tint" ? tint(base,color) : base;
    const style = {background:surface,color:ink(surface),"--tone":indicator(surface,color)} as CSSProperties;
    if (isGroup(p)) return <div key={p.id} data-kind={p.kind} data-surface={p.surface} style={style}>
      {scene.parts.filter(child => child.parent === p.id).map(child => render(child,surface,color))}
    </div>;
    const region = "view-"+view+"-"+p.id;
    const label = partText(p,view);
    const level = valueAt(p.level,view);
    return <div key={p.id} data-part={p.id} data-kind={p.kind} data-surface={p.surface}
      data-region={region} aria-current={region === selected || undefined} style={style}
      role={interactive ? "button" : undefined} tabIndex={interactive ? 0 : undefined}
      aria-label={p.layers ? label : undefined}
      onKeyDown={event => {
        if (interactive && event.key === " ") { event.preventDefault(); event.currentTarget.click(); }
      }}>
      {p.layers ? <Artwork layers={p.layers} view={view} reduced={reduced}/> :
        <motion.span key={label} initial={reduced || !changed ? false : {opacity:.45}} animate={{opacity:1}}
          transition={viewTransition(reduced,0)}>{label}</motion.span>}
      {level !== undefined && <div className="composition-meter" aria-hidden="true">
          {reduced ? <div style={{transform:"scaleX("+level/100+")"}}/>
            : <motion.div initial={false} animate={{scaleX:level/100}} transition={viewTransition(false,1)}/>}
      </div>}
    </div>;
  }
  return <section className="composition" data-font={scene.font} style={{background,color:ink(background)}}>
    <header>
      <h2 data-region="title">{scene.title}</h2>
      {scene.views && <div role="group" aria-label={scene.title}>
        {scene.views.map((name,i) => <button type="button" key={name} aria-pressed={i===view}
          style={i===view ? {background:ink(background),color:background} : undefined}
          data-region={"view-"+i} onClick={() => choose(i)}>{name}</button>)}
      </div>}
    </header>
    <div className="composition-body" aria-live="polite">
      {scene.parts.filter(p => !p.parent).map(p => render(p,background,accent))}
    </div>
  </section>;
}
