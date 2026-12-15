import type { Story } from "@ls/catalog";
import "./story.css";

type SymbolName = Story["stages"][number]["symbol"];
const sun = <><circle cx="50" cy="48" r="21" fill="#ffbd54"/>
  <g className="rays">{Array.from({length:12},(_,i)=><path key={i} d="M50 15v6" transform={"rotate("+i*30+" 50 48)"}/>)}</g></>;
const cloud = <path fill="#fff" d="M28 64a13 13 0 0 1-2-26 22 22 0 0 1 43-3 15 15 0 1 1 4 29Z"/>;
const waves = <path d="M14 62q9-9 18 0t18 0t18 0t18 0M18 73q8-7 16 0t16 0t16 0t16 0"/>;
export const pictures = {
  phone:<><rect x="28" y="9" width="44" height="82" rx="9" fill="#5f8eb2"/>
    <rect x="33" y="17" width="34" height="62" rx="4" stroke="none" fill="#14314f"/>
    <path d="M46 85h8M40 39l9-8 10 8M49 32v18m-8 8h17" stroke="#74f6eb"/></>,
  air:<><g stroke="#368d9f" fill="none" strokeWidth="5"><path d="M12 37h40a10 10 0 1 0-10-10M18 50h62a9 9 0 1 0-9-9M9 63h41a10 10 0 1 1-10 10"/></g></>,
  soil:<><path d="M13 46H87L80 86H20Z" fill="#b07a4d"/><path d="M13 46Q25 37 50 44Q70 37 87 46L85 57Q66 67 43 57L15 59Z" fill="#77462c"/>
    <path d="M50 46V29Q32 35 24 15Q49 9 50 29Q54 11 77 16Q69 37 50 29" fill="#8cddb5"/><path d="M32 67h6m26 6h4" stroke="#f1d4a4"/></>,
  solar:<><circle cx="69" cy="23" r="13" fill="#ffbf60"/><path fill="#90c8ef" d="M22 36h56l10 34H12Z"/><path d="M42 36 38 70M59 36l4 34M18 53h64M50 71v12m-14 0h28"/></>,
  turbine:<><path d="m47 44-4 42h14l-4-42" fill="#fff"/><g className="rotor">
    {[0,120,240].map(a=><path key={a} transform={"rotate("+a+" 50 43)"} d="M50 43Q37 29 51 7L54 32Z" fill="white"/>)}
    <circle cx="50" cy="43" r="6" fill="#bbd7f9"/></g></>,
  sun, cloud:<><circle cx="67" cy="30" r="14" fill="#ffbf60"/>{cloud}</>,
  water:<><path fill="#64d4ed" d="M50 13Q22 49 50 53Q78 49 50 13Z"/>{waves}</>,
  rain:<><g transform="translate(0 -12)">{cloud}</g><path className="falling" d="m33 61-5 10m22-10-7 16m22-16-5 10"/></>,
  moon:<><path fill="#f8f0d8" d="M68 19A32 32 0 1 0 82 65 33 33 0 0 1 68 19Z"/><path d="M67 36v12m-6-6h12M23 19v8m-4-4h8"/></>,
  earth:<><circle cx="50" cy="50" r="32" fill="#76c8ea"/><path fill="#b5e6ae" d="m24 32 19-12 10 7-12 11 5 8-6 8-16-6Zm25 23 11-7 19 10-13 17-9 3 1-11Z"/></>,
  leaf:<><path fill="#8cddb5" d="M24 69Q6 28 79 17Q86 79 38 73Z"/><path d="m18 83 46-48M35 66l-2-16m13 6 15 1"/></>,
  heat:<><path fill="#ffac69" d="M46 13C53 35 11 45 29 70Q46 90 68 73C82 58 68 36 60 33L57 43Q59 23 46 13Z"/><path fill="#ffe393" d="M51 50Q27 79 51 79Q71 78 51 50Z"/></>,
  code:<><rect x="12" y="20" width="76" height="60" rx="9" fill="white"/><path d="M12 34h76M22 27h1m7 0h1m5 20-10 9 10 9m28-18 10 9-10 9M54 44l-8 24"/></>,
  branch:<><path d="M34 25v50m0-13C34 43 67 62 67 32"/>{[[34,25],[34,75],[67,25]].map(([x,y])=><circle key={x+"-"+y} cx={x} cy={y} r="8" fill="#fff"/>)}</>,
  test:<><rect x="24" y="19" width="52" height="66" rx="9" fill="white"/><rect x="38" y="14" width="24" height="12" rx="4" fill="#7ddcbc"/><path d="m34 53 11 11 21-23"/></>,
  error:<><path fill="#ffbf91" d="M45 21q5-8 10 0l30 50q3 7-6 7H21q-9 0-6-7Z"/><path d="M50 39v16m0 10v1"/></>,
  server:<>{[19,43,67].map(y=><g key={y} transform={"translate(0 "+y+")"}><rect x="18" width="64" height="17" rx="5" fill="white"/><path d="M28 9h1m8 0h1m15 0h18"/></g>)}</>,
  data:<><path fill="white" d="M22 26v48c0 13 56 13 56 0V26Z"/><ellipse cx="50" cy="26" rx="28" ry="10" fill="#9ccdeb"/><path d="M22 42c0 13 56 13 56 0M22 58c0 13 56 13 56 0"/></>,
  chip:<><rect x="25" y="25" width="50" height="50" rx="7" fill="white"/><rect x="38" y="38" width="24" height="24" rx="3" fill="#aba6ff"/>{[35,50,65].map(x=><path key={x} d={`M${x} 16v9m0 50v9M16 ${x}h9m50 0h9`}/>)}</>,
  signal:<><path d="M14 37q36-33 72 0M25 49q25-24 50 0M36 62q14-14 28 0"/><circle cx="50" cy="74" r="6" fill="white"/></>,
  box:<><path fill="#ffce96" d="M50 13 82 31V69L50 87 18 69V31Z"/><path d="m18 31 32 18 32-18M50 49v38m-16-65 32 18v14"/></>,
  truck:<><path fill="white" d="M12 30h48v37H12Zm48 10h15l13 16v11H60Z"/><path d="M67 43v12h17"/><circle cx="28" cy="69" r="8" fill="#8bcee3"/><circle cx="72" cy="69" r="8" fill="#8bcee3"/></>,
  factory:<><path fill="white" d="M14 77V41l24-14v15l24-15v15h5l2-23h10l3 58Z"/><path d="M24 59h6m12 0h6m12 0h6"/></>,
  person:<><circle cx="50" cy="35" r="16" fill="#fed4ab"/><path fill="white" d="M20 80c0-35 60-35 60 0Z"/></>,
  light:<><path fill="#ffe793" d="M39 66c0-12-13-11-13-26a24 24 0 0 1 48 0c0 15-13 14-13 26Z"/><path d="M41 74h18m-14 8h10M50 65V49l-9-9m9 9 9-9"/></>,
  energy:<path fill="#ffd061" d="M58 11 23 55h22L41 89l36-49H54Z"/>,
  time:<><circle cx="50" cy="50" r="32" fill="#fff"/><path d="M50 29v22l14 10"/></>,
  node:<><path d="m26 68 24-42 24 42Z"/>{[[26,68],[50,26],[74,68]].map(([x,y])=><circle key={x} cx={x} cy={y} r="10" fill="#fff"/>)}</>,
// The additional glyphs belong to performance actors only. Story symbols
// remain constrained by their existing persisted catalog contract.
} satisfies Record<SymbolName | "phone" | "soil" | "air", React.ReactNode>;

function Illustration({symbol}:{symbol:SymbolName}) {
  return <svg className="illustration" aria-hidden="true" viewBox="0 0 104 104">
    <circle cx="52" cy="52" r="47" fill="var(--wash)"/>
    <circle cx="52" cy="52" r="50" fill="none" stroke="var(--ink)" strokeOpacity=".3" pathLength="1" strokeDasharray="1" style={{strokeDashoffset:"calc(1 - var(--reveal, 1))"}}/>
    <g transform="translate(2 2)" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none">
      {pictures[symbol]}
    </g>
  </svg>;
}

const names = {sequence:"Process",cycle:"Cycle",compare:"Comparison"};

export function StoryVisual({story,focus,interactive,selected}:{
  story:Story; focus:boolean; interactive:boolean; selected?:string|undefined;
}) {
  const {title,stages,relation} = story;
  if(!focus) return <>
    <span className="source">{names[relation]}</span>
    <span className="heading" data-region="title">{title}</span>
  </>;
  return <div className={"story "+relation} data-story={relation}>
    <div className="story-caption"><span>{names[relation]}</span><i/>{relation==="compare"?"A / B":stages.length+" stages"}</div>
    <h2 data-region="title" aria-current={selected==="title" || undefined}>{title}</h2>
    <div className="story-path" role="list" aria-label={names[relation]}>
      {stages.map(({label,detail,symbol},i)=>{
        const id = "step-"+i;
        return <div role="listitem" key={id} data-stage={i}>
          <div role={interactive ? "button" : undefined} tabIndex={interactive ? 0 : undefined}
            data-region={id} aria-current={selected===id || undefined}
            onKeyDown={e=>{if(interactive && e.key===" "){e.preventDefault();e.currentTarget.click();}}}>
            <Illustration symbol={symbol}/>
            <span className="story-copy"><strong>{label}</strong>{detail && <span>{"\n"+detail}</span>}</span>
          </div>
          {relation!=="compare" && i>0 && <svg className="connector" viewBox="0 0 42 14" aria-hidden="true">
            <path d="M1 7H39m-6-5 6 5-6 5" pathLength="1"/>
          </svg>}
          {relation==="cycle" && i===stages.length-1 && <i className="return-path" aria-hidden="true"/>}
        </div>;
      })}
    </div>
  </div>;
}
