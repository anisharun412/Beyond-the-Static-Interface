import {memo,useId} from "react";
import type {Stage} from "@ls/catalog";
import {waterRole,type Treatment} from "./stageDesign";

type Point={x:number;y:number};
const series=(n:number)=>Array.from({length:n},(_,i)=>i);

// The board is decorative. Every identifiable participant remains a real,
// focusable target placed by the layout solver. All motion uses the cue clock.
export const StageArt=memo(function StageArt({look,w,h,time,points,hasSun}:{
  look:Treatment;w:number;h:number;time:number;points:Map<string,Point>;hasSun:boolean;
}){
  const key=useId().replace(/[^a-zA-Z0-9]/g,"");
  const paint=(id:string)=>"url(#"+key+id+")";
  if(look==="watershed"){
    const unit=Math.min(w/1050,h/370);
    const sun=w*.083;
    const drift=24*time;
    return <g>
      <defs>
        <linearGradient id={key+"sky"} x2="0" y2="1">
          <stop stopColor="#a9d9ef"/><stop offset=".53" stopColor="#e0f3eb"/><stop offset="1" stopColor="#fff2be"/>
        </linearGradient>
        <linearGradient id={key+"lake"} x2="0.25" y2="1">
          <stop stopColor="#5fc5ce"/><stop offset="1" stopColor="#1473a3"/>
        </linearGradient>
        <radialGradient id={key+"sun"}><stop stopColor="#ffef9c"/><stop offset="1" stopColor="#ffe18e" stopOpacity="0"/></radialGradient>
      </defs>
      <rect width={w} height={h} fill={paint("sky")}/>
      {!hasSun && <g data-decoration="sun" transform={`translate(${sun} ${h*.205}) scale(${unit})`}>
        <circle r="132" fill={paint("sun")}/>
        <circle r={44+3*Math.sin(time*2*Math.PI)} fill="#ffe496" opacity=".55"/>
        <circle r="32" fill="#ffca57"/><circle r="28" fill="#fff5af"/>
      </g>}
      <g transform={`translate(${-drift} 0)`} fill="#fff" opacity=".68">
        {[.12,.47,.83].map((x,i)=><path key={x} transform={`translate(${x*w} ${h*[.38,.12,.3][i]}) scale(${unit})`}
          d="M-65 0Q-54-12-37-9Q-19-43 11-23Q25-26 35-10Q62-11 77 0Z"/>)}
      </g>
      <g transform={`scale(${w/1200} ${h/430})`}>
        <path d="M0 253L110 186 147 211 236 154 341 240 485 115 600 210 720 146 831 213 974 125 1133 233 1200 164V430H0Z" fill="#9dc9c5"/>
        <path d="M0 271L121 211 246 283 387 246 550 284 687 208 771 228 906 77 1097 260 1200 190V430H0Z" fill="#6499a3"/>
        <path d="M906 77L862 186 894 168 877 206 961 263 1030 249Z" fill="#44768e"/>
        <path d="M906 77L828 164 866 142 872 154 898 126 906 150 930 139 962 150Z" fill="#f6fffc"/>
        <path d="M485 115L434 159 468 146 485 153 496 134 535 157Z" fill="#effcf5"/>
        <path d="M0 242Q143 192 366 285Q470 307 652 245T954 234T1200 206V430H0Z" fill="#5eaf88"/>
        <path d="M0 278Q250 212 480 307Q600 325 770 275T1200 235V430H0Z" fill="#348773"/>
        <path d="M887 219Q697 257 813 272T687 314Q696 300 778 284Q793 280 766 273Q668 250 887 219" fill="#b3edf1"/>
        <path d="M0 299Q143 288 364 308Q490 323 709 291L765 308 605 336 770 362 920 430H0Z" fill={paint("lake")}/>
        <path d="M1200 256Q968 250 768 302L624 337Q757 356 841 430H1200Z" fill="#22655d"/>
        <path d="M1200 318Q951 294 772 365Q858 382 895 430H1200Z" fill="#124954"/>
        <g fill="none" stroke="#dcffff" strokeLinecap="round">
          {series(32).map(i=><path key={i} opacity={.25+(i%4)*.09} strokeWidth={1+i%3}
            d={`M${(i*117)%550+9*Math.sin(i+time*10)} ${324+i%9*12} h${12+(i*13)%68}`}/>)}
        </g>
        {series(26).map(i=>{
          const x=830+(i*89)%385,y=356-(x-830)*.05+Math.sin(i)*28;
          return <path key={i} d="M0 0l-11 21h6l-11 20h11l-14 21h38L5 41h11L5 21h6Z"
            transform={`translate(${x} ${y}) scale(${.38+(i%6)*.15})`} fill={i%3===0?"#144455":"#113b48"}/>;
        })}
      </g>
      <g transform={`translate(${w*.42+time*30} ${h*.26}) scale(${unit})`} stroke="#396678" strokeWidth="2" fill="none">
        <path d="M0 0q7 0 12 6q5-7 14-8m10 19q6-1 9 4q4-5 9-6"/>
      </g>
    </g>;
  }
  if(look==="signal")return <g>
    <defs>
      <pattern id={key+"grid"} width="28" height="28" patternUnits="userSpaceOnUse">
        <circle cx="1" cy="1" r=".95" fill="#92d9e9" opacity=".24"/>
      </pattern>
      <radialGradient id={key+"glow"}><stop stopColor="#1f5975"/><stop offset="1" stopColor="#1f5975" stopOpacity="0"/></radialGradient>
    </defs>
    <rect width={w} height={h} fill={paint("grid")}/>
    {[...points.values()].map(({x,y},i)=><g key={i} transform={`translate(${x} ${y})`}>
      <circle r={Math.min(116,w*.15)} fill={paint("glow")} opacity=".6"/>
      <path d="M-62-37v-21h19M62-37v-21H43M-62 30v19h16M62 30v19H46" fill="none" stroke="#5790ae" opacity=".45"/>
    </g>)}
  </g>;
  if(look==="orbit")return <g>
    {series(112).map(i=><circle key={i} cx={w*((i*71)%113)/113} cy={h*((i*i*13+9)%127)/127}
      r={i%7===0?1.3:.65} fill="#fff" opacity={.2+(i%5)*.12}/>)}
    {[.32,.44,.55].map(r=><ellipse key={r} cx={w/2} cy={h/2} rx={w*r} ry={h*r} fill="none" stroke="#ada9ff" opacity=".18"/>)}
  </g>;
  if(look==="grove")return <g fill="#689952" opacity=".12">
    {series(16).map(i=><path key={i} transform={`translate(${w*(i%2)} ${h*(i/16)}) rotate(${i%2?180:0}) scale(${1+i%4*.55})`}
      d="M0 0 Q22-50 89-39 Q72 6 0 0Z"/>)}
  </g>;
  return <g fill="#a8371a" opacity=".07" fontFamily="Georgia" fontSize={Math.min(182,h*.4)}>
    {[...points.values()].map(({x,y},i)=><text key={i} textAnchor="middle" x={x} y={y}>{String(i+1).padStart(2,"0")}</text>)}
  </g>;
});

export function WaterMark({actor,time}:{actor:Stage["actors"][number];time:number}){
  const role=waterRole(actor);
  const cloud=<path fill="white" stroke="#3e7795" strokeWidth="2.5" d="M22 65a14 14 0 0 1 1-28 19 19 0 0 1 36-8 16 16 0 0 1 24 12 12 12 0 0 1-3 24Z"/>;
  return <svg viewBox="0 0 100 100" data-symbol={role??"water"} aria-hidden="true" strokeLinecap="round">
    {role==="cloud"?<g transform={`translate(0 ${3*Math.sin(time*8)})`}>{cloud}</g>:
     role==="rain"?<><g transform="translate(0 -10)">{cloud}</g>
       {[26,40,54,68].map((x,i)=><path key={i} stroke="#085f96" strokeWidth="5"
         d={`M${x} ${60+14*((i*.25+time*5)%1)}l-4 9`}/>)}</>:
     role==="air"?<g fill="none" stroke="#116583" strokeWidth="5"
        transform={`translate(${4*Math.sin(time*10)} 0)`}>
        <path d="M14 37h38a10 10 0 1 0-10-10M19 50h58a9 9 0 1 0-9-9M12 63h38a10 10 0 1 1-10 10"/>
      </g>:
     role==="vapor"?<g fill="none" stroke="#17768c" strokeWidth="5">
       {[30,50,70].map((x,i)=><path key={x} transform={`translate(${x} ${4*Math.sin(i+time*12)})`}
         d="M-4 74C-22 52 19 49 0 23m-9 9 9-9 9 7"/>)}</g>:
     role==="river"?<><path d="M4 74 39 21 60 58 75 29 97 74Z" fill="#478477"/>
       <path d="M15 58 39 21 51 43 39 38 32 47Z" fill="#fff"/><path d="M46 52Q76 59 43 67T85 84H31Q8 73 40 64T46 52" fill="#9ce8f6"/></>:
       <><path d="M50 7C42 20 26 34 26 48a24 24 0 1 0 48 0C74 34 58 20 50 7Z" fill="#1376b3" stroke="#fff" strokeWidth="3"/>
       <path d="M37 50q1 8 9 10M14 78q9-6 18 0t18 0t18 0t18 0" fill="none" stroke="white" strokeWidth="5"/></>}
  </svg>;
}
