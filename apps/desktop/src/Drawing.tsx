import type { Visual } from "@ls/catalog";
import "./drawing.css";

export function Drawing({visual, selected}:{visual:Visual;selected:boolean}) {
  return <span data-region="visual" className="drawing" aria-current={selected || undefined}>
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false" strokeLinejoin="round" strokeLinecap="round">
      {visual.layers.map((layer,i)=>
        <g key={i} data-ink="" fill={layer.fill ?? "none"} stroke={layer.stroke} strokeWidth={layer.width ?? 1.5}
          strokeDasharray={layer.draw ? "1 1" : undefined}>
          {layer.circle
            ? <circle pathLength="1" cx={layer.circle[0]} cy={layer.circle[1]} r={layer.circle[2]}/>
            : <path pathLength="1" d={layer.path}/>}
        </g>)}
    </svg>
    <strong>{visual.title}</strong>{visual.caption && <>{"\n"}<span>{visual.caption}</span></>}
  </span>;
}
