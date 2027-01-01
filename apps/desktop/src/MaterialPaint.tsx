import type {Mark} from "@ls/catalog";

// Styling stays inside the original silhouette. No new hit regions,
// external resources, masks or clocks are introduced. Stops are derived
// from the interpolated signal color on every frame, including seeks.
function tones(ink:string){
  const hex=ink.length===4?ink.slice(1).replace(/./g,c=>c+c):ink.slice(1);
  const source=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16));
  const peak=Math.max(...source);
  return (t:number)=>"#"+source.map(v=>{
    const light=Math.max(0,t)*peak/255;
    return Math.round(t<0?v*(1+t):v+(255-v)*light).toString(16).padStart(2,"0");
  }).join("");
}

export function materialPaint(m:Mark,id:string,finish:"alloy"|"luminous"|"section"){
  if(m[0]==="text" || m[0]==="line")return;
  if(m[0]==="path" && m[4]>0){
    // A gradient in object bounding box units needs a two-dimensional
    // curve. Keep straight lines and fine construction strokes solid.
    if(m[4]<4 || !/[CQ]/.test(m[2]))return;
    const coords=m[2].match(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g)!.map(Number);
    const xs=coords.filter((_,i)=>!(i%2)),ys=coords.filter((_,i)=>i%2);
    const w=Math.max(...xs)-Math.min(...xs),h=Math.max(...ys)-Math.min(...ys);
    if(w<1 || h<1)return;
    const tone=tones(m[3]);
    return <>
      <defs><linearGradient id={id} x1="0" y1="0" x2={w>h?"1":"0"} y2={w>h?"0":"1"}>
        <stop stopColor={tone(-.32)}/><stop offset=".25" stopColor={m[3]}/>
        <stop offset=".39" stopColor={tone(.48)}/><stop offset=".51" stopColor={tone(.1)}/>
        <stop offset=".82" stopColor={m[3]}/><stop offset="1" stopColor={tone(-.34)}/>
      </linearGradient></defs>
      <path data-ink={m[3]} d={m[2]} fill="none" stroke={"url(#"+id+")"} strokeWidth={m[4]} strokeLinejoin="round"/>
    </>;
  }
  if(m[0]==="circle" && m[4]<6 || m[0]==="rect" && Math.min(m[4],m[5])<5)return;
  const ink=m[0]==="circle"?m[5]:m[0]==="rect"?m[6]:m[3];
  const tone=tones(ink),fill="url(#"+id+")";
  const round=m[0]==="circle";
  const glass=finish==="luminous";
  const upright=m[0]==="rect" && m[5]>m[4];
  const stops=round?[[0,-.21],[.22,.05],[.33,.34],[.46,0],[.67,-.27],[.83,.19],[1,-.16]]:
    [[0,.25],[.07,.14],[.22,0],[.84,-.18],[.96,-.34],[1,-.16]];
  return <>
    <defs>{finish==="section"?
      <pattern id={id} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
        <rect width="5" height="5" fill={ink}/>
        <path d="M2 0V5" stroke={tone(-.38)} strokeWidth="1"/>
      </pattern>:glass?
      <radialGradient id={id} cx="39%" cy="33%" r="69%">
        <stop stopColor={tone(.56)}/><stop offset=".34" stopColor={tone(.14)}/>
        <stop offset=".68" stopColor={ink}/><stop offset=".96" stopColor={tone(-.32)}/>
        <stop offset="1" stopColor={tone(-.1)}/>
      </radialGradient>:
      <linearGradient id={id} x1="0" y1="0" x2={round?".71":upright?"1":".07"} y2={round?"1":upright?".08":"1"}>
        {stops.map(([offset,value])=><stop key={offset} offset={offset} stopColor={tone(value)}/>)}
      </linearGradient>}</defs>
    {m[0]==="circle"?<circle data-ink={ink} cx={m[2]} cy={m[3]} r={m[4]} fill={fill}/>:
      m[0]==="rect"?<rect data-ink={ink} x={m[2]} y={m[3]} width={m[4]} height={m[5]} rx={m[7]} fill={fill}/>:
      <path data-ink={ink} d={m[2]} fill={fill}/>}
  </>;
}
