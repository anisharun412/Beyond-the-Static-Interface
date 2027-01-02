import {useId} from "react";
import {drawingTime,sliderPosition,sampleMotion,sampleStudio} from "@ls/choreography";
import {luminance,type Mark,type Studio,type Trace} from "@ls/catalog";
import {materialPaint} from "./MaterialPaint";
import "./authored.css";

type Controls={index:number;interactive:boolean;selected?:string;hold:()=>void};

const rgb=(s:string)=>s.length===4?"#"+s.slice(1).replace(/./g,c=>c+c):s;

// Check the actual tweened color. A transition between two readable endpoints
// can still pass through an unreadable middle frame.
function readable(ink:string,paper:string){
  const base=luminance(rgb(paper));
  const contrast=(hex:string)=>{
    const value=luminance(hex);
    return (Math.max(value,base)+.05)/(Math.min(value,base)+.05);
  };
  const source=rgb(ink);
  if(contrast(source)>=4.5)return ink;
  const target=base>.179?0:255;
  for(let i=1;i<=16;i++){
    const color="#"+[1,3,5].map(offset=>{
      const start=parseInt(source.slice(offset,offset+2),16);
      return Math.round(start+(target-start)*i/16).toString(16).padStart(2,"0");
    }).join("");
    if(contrast(color)>=4.5)return color;
  }
  return base>.179?"#000":"#fff";
}

// A closed storyboard contour is a material surface, even if its author
// also specified an edge width. Keep open strokes and older Studio art intact.
function surface(d:string,color:string,edge:number,id:string,hatch:number,finish?:Studio["finish"]){
  const shade=(amount:number)=>"#"+[1,3,5].map(offset=>{
    const c=parseInt(rgb(color).slice(offset,offset+2),16);
    return Math.round(c+Math.abs(amount)*((amount>0?255:0)-c)).toString(16).padStart(2,"0");
  }).join("");
  if(finish==="flat")return <path d={d} fill={color} fillRule="evenodd" stroke={shade(-.35)} strokeWidth={edge||.65}/>;
  return <>
    <defs>{finish==="luminous"?<radialGradient id={id} cx="45%" cy="42%" r="65%">
      <stop stopColor={shade(.57)}/><stop offset=".64" stopColor={color}/>
      <stop offset="1" stopColor={shade(-.38)}/>
    </radialGradient>:finish==="alloy"?<linearGradient id={id} x1="0%" y1="0%" x2="8%" y2="100%">
      <stop stopColor={shade(-.36)}/><stop offset=".16" stopColor={shade(.23)}/>
      <stop offset=".24" stopColor={shade(.56)}/><stop offset=".42" stopColor={color}/>
      <stop offset=".76" stopColor={shade(-.28)}/><stop offset=".91" stopColor={shade(.1)}/>
      <stop offset="1" stopColor={shade(-.38)}/>
    </linearGradient>:<linearGradient id={id} x1="0%" y1="0%" x2="28%" y2="100%">
      <stop offset="0%" stopColor={shade(.28)}/>
      <stop offset="42%" stopColor={color}/>
      <stop offset="100%" stopColor={shade(-.27)}/>
    </linearGradient>}</defs>
    <path d={d} fill={"url(#"+id+")"} fillRule="evenodd" stroke={shade(-.31)}
      strokeWidth={edge || .45} strokeLinejoin="round"/>
    {!!hatch && <>
      <defs><pattern id={id+"-cut"} width="6" height="6" patternUnits="userSpaceOnUse"
        patternTransform={"rotate("+hatch+")"}>
        <line x1="0" y1="0" x2="0" y2="6" stroke="#fff" opacity=".48" strokeWidth="1.4"/>
      </pattern></defs>
      <path d={d} fill={"url(#"+id+"-cut)"} fillRule="evenodd" pointerEvents="none"/>
    </>}
  </>;
}

function shape(m:Mark,paper:string,material?:string,hatch=0,finish?:Studio["finish"]){
  switch(m[0]){
    case "rect":return <rect x={m[2]} y={m[3]} width={m[4]} height={m[5]} fill={m[6]} rx={m[7]}/>;
    case "circle":return <circle cx={m[2]} cy={m[3]} r={m[4]} fill={m[5]}/>;
    case "line":return <line x1={m[2]} y1={m[3]} x2={m[4]} y2={m[5]} stroke={m[6]} strokeWidth={m[7]}/>;
    case "text":return <text x={m[2]} y={m[3]} fill={readable(m[5],paper)} fontSize={m[6]}
      stroke={paper} strokeWidth={Math.max(1,m[6]*.16)} paintOrder="stroke"
      textAnchor="middle" dominantBaseline="central">{m[4]}</text>;
    case "path":return material && m[2].split(/M/i).slice(1).every(s=>/Z\s*$/i.test(s))
      ?surface(m[2],m[3],m[4],material,hatch,finish)
      :<path d={m[2]} fill={m[4]?"none":m[3]} stroke={m[4]?m[3]:"none"} strokeWidth={m[4]} strokeLinejoin="round"/>;
  }
}
export function StudioView({scene,index,time,progress,interactive,selected,hold,compare}:Controls & {compare?:boolean;scene:Studio;time:number;progress:number}){
  const paintId=useId();
  const tracks=new Map<string,number[][]>();
  const groups=new Map<string,{transform:string;alpha:number}>();
  for(const track of scene.tracks??[]){
    if(track.frame!==index)continue;
    if("id" in track){tracks.set(track.id,track.points);continue;}
    const [cx,cy]=track.pivot;
    const [x,y,a,s,alpha]=sampleMotion(track.points,progress);
    const transform="translate("+(cx+x)+" "+(cy+y)+") rotate("+a+") scale("+s+") translate("+(-cx)+" "+(-cy)+")";
    for(const member of track.members)groups.set(member,{transform,alpha});
  }
  const layers=sampleStudio(scene.frames,index,drawingTime(scene.frames[index],index,time,progress));
  // Keep moving pointers and plotted curves behind the annotations.
  // Stable ordering preserves the author's draw order within each layer.
  layers.sort((a,b)=>Number(a.mark[0]==="text")-Number(b.mark[0]==="text"));
  const story=scene.frames[index].some(m=>m[1].startsWith("take-")) &&
    scene.frames[index].some(m=>m[1].startsWith("story-"));
  const labels=new Map<string,string>();
  let subject="";
  if(story)for(const [i,frame] of scene.frames.entries()){
    const prefix="subject-"+i+"-";
    const label=frame.find(m=>m[1].startsWith(prefix));
    if(label?.[0]!=="text")continue;
    const key="story-"+label[1].slice(prefix.length);
    labels.set(key,label[4]);
    if(i===index)subject=key;
  }
  const section=index>0 && labels.has("story-pad") && labels.has("story-upper");
  const cut=scene.finish==="section" && scene.frames[index].some(m=>m[0]==="text" &&
    m[1]==="take-"+index && m[4].endsWith("Cross-section"));
  // Older recordings inferred the finish from their readout decoration.
  const legacy=!scene.finish && scene.frames[0].some(m=>m[0]==="line" && m[1].startsWith("trend-axis-"));
  const finish=scene.finish??(legacy?(scene.frames[0].some(m=>m[0]==="text" && m[1].startsWith("v-") &&
    /intensity|light|luminance|brightness|glow/i.test(m[4]))?"luminous":"alloy"):"flat");
  const painted=layers.map(({mark,opacity,departing},order)=>{
      let paper=scene.background;
      if(mark[0]==="text"){
        const x=mark[2],y=mark[3];
        for(let j=order-1;j>=0;j--){
          const {mark:base,opacity}=layers[j];
          if(opacity<.5)continue;
          // Film evidence stays outside the moving world. An untransformed
          // world rectangle under this coordinate isn't its background.
          if(!groups.has(mark[1]) && mark[1].startsWith("v-") &&
            base[1].startsWith("art-") && groups.has(base[1]))continue;
          if(base[0]==="rect" && x>=base[2] && x<=base[2]+base[4] && y>=base[3] && y<=base[3]+base[5]){
            paper=base[6];break;
          }
          if(base[0]==="circle" && Math.hypot(x-base[2],y-base[3])<=base[4]){
            paper=base[5];break;
          }
        }
      }
      const id=mark[1],region="cue-"+index+"-"+id;
      const name=labels.get(id);
      const hatch=section && id==="story-upper"?38:section && id==="story-lower"?-38:
        cut && id!==subject?(order%2?36:-36):0;
      const points=tracks.get(id);
      const follow=!departing || story && id.startsWith("story-");
      const [x,y,angle,scale,alpha]=points && follow?sampleMotion(points,progress):[0,0,0,1,1];
      const group=follow?groups.get(id):undefined;
      const visible=opacity*alpha*(group?.alpha??1);
      const active=interactive && !departing && visible>(story?.15:0);
      return <g key={(departing?"old/":"")+id} transform={group?.transform}>
        <g opacity={visible}
        style={points && follow?{transformBox:"fill-box",transformOrigin:"center",
          transform:"translate("+x+"px,"+y+"px) rotate("+angle+"deg) scale("+scale+")"}:undefined}
        pointerEvents={active?"visiblePainted":"none"}
        aria-hidden={departing || undefined} role={active?"button":undefined} tabIndex={active?0:undefined}
        aria-label={mark[0]==="text"?mark[4]:name??id.replace(/[_-]+/g," ")}
        data-subject={subject===id && !departing || undefined}
        data-studio-progress={active?progress:undefined} data-studio-entrance={active?time:undefined}
        data-region={departing?undefined:region} aria-current={selected===region || undefined}
        onPointerDown={active?hold:undefined} onClick={active?hold:undefined}
        onKeyDown={e=>{
          if(active && (e.key==="Enter" || e.key===" ")){
            e.preventDefault();e.stopPropagation();hold();
            if(e.key===" ")e.currentTarget.dispatchEvent(new MouseEvent("click",{bubbles:true}));
          }
        }}>{name && <title>{name}</title>}
        {(finish!=="flat" && id.startsWith("art-")?materialPaint(mark,paintId+"-paint-"+order,finish):undefined) ??
          shape(mark,paper,story && id.startsWith("story-")?paintId+"-surface-"+order:undefined,hatch,scene.finish)}</g></g>;
    });
  // Only the moving world is cropped. Its shot label stays in screen space.
  const high=compare && scene.semantic?.wiring?.highEnd;
  const position=high?sliderPosition(layers):undefined;
  const output=position===undefined?undefined:high==="left"?1-position:position;
  return <svg className="authored-view" viewBox={high?"0 0 480 282":"0 0 480 240"} aria-label={scene.title}
    strokeLinecap="round" strokeLinejoin="round">
    {story?<><svg x="0" y="26" width="480" height="212" viewBox="0 26 480 212" overflow="hidden">
      {painted.filter((_,i)=>layers[i].mark[1].startsWith("story-"))}
    </svg>{painted.filter((_,i)=>!layers[i].mark[1].startsWith("story-"))}</>:painted}
    {high && output!==undefined && <g data-fraction={output} pointerEvents="none">
      <rect x="0" y="241" width="480" height="41" fill="#112d35"/>
      <text x="12" y="266" fill="white" fontSize="14">{high==="left"?"Left":"Right"} high · Unloaded output</text>
      <rect x="223" y="257" width="166" height="9" rx="4" fill="#47646b"/>
      <rect x="223" y="257" width={166*output} height="9" rx="4" fill="#86edd6"/>
      <text x="462" y="267" textAnchor="end" fill="white" fontSize="16">{(output*100).toFixed(1)}%</text>
    </g>}
  </svg>;
}

export function TraceView({trace,index,interactive,selected,hold}:Controls & {trace:Trace}){
  const f=trace.frames[index];
  const hit=(id:string)=>{
    const region="cue-"+index+"-"+id;
    return {"data-region":region,"aria-current":selected===region || undefined,
      disabled:!interactive,onPointerDown:hold,onClick:hold};
  };
  return <div className="execution-view">
    <div className="source-lines">
      <strong>{trace.kind==="walkthrough"?"Illustrative walkthrough":"Local simulation"}</strong>
      {trace.code.map((line,j)=>j+1===f.line
        ? <button type="button" key={j} {...hit("line"+f.line)}><small>{j+1}</small>{line}</button>
        : <div key={j}><small>{j+1}</small>{line}</div>)}
    </div>
    <div className="state-view">
      {trace.values && <><strong>Array {trace.target!==undefined && " · Target "+trace.target}</strong>
        <div>{trace.values.map((v,j)=><button type="button" key={j} {...hit("cell"+j)}
          data-match={f.match?.includes(j)} data-cursor={j===f.cursor}
          data-outside={f.range && (j<f.range[0] || j>f.range[1])}>
          <small>{j}</small>{v}</button>)}</div></>}
      <strong>Variables</strong>
      <div>{f.variables.map(({name,value},j)=><button type="button" key={name} {...hit("var"+j)}>
        <small>{name}</small>{value}</button>)}</div>
      {f.entries && <><strong>Seen · value → index</strong>
        <div>{!f.entries.length && "Empty"}{f.entries.map(([v,at],j)=><button type="button" key={v} {...hit("entry"+j)}>
          {v} → {at}</button>)}</div></>}
    </div>
  </div>;
}
