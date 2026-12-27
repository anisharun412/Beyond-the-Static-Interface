import type {Studio} from "@ls/catalog";
import {move,pen} from "./art.ts";

type Actor={label:string;id:string};
type Edge={from:number;to:number};

export function reflectedRange(question:string){
  return /\bultrasonic\b/i.test(question) && /\becho\b/i.test(question) && /\bdistance\b/i.test(question) &&
    !/\bone[- ]way|bistatic|without\b/i.test(question);
}

// Put the reflector beside the transducer in A → B → A → C.
// Transfer IDs and the order of the actual events remain unchanged.
export function studyFor(question:string,actors:Actor[],edges:Edge[]){
  if(actors.length>5 || edges.some((e,i)=>i>0 && edges[i-1].to!==e.from))return;
  const order=[edges[0].from,...edges.map(e=>e.to)];
  if(reflectedRange(question) && order[0]===order[2])order.shift();
  if(order.length!==actors.length || new Set(order).size!==actors.length)return;
  const width=actors.length===5?88:104;
  if(actors.some(a=>Array.from(a.label).reduce((n,c)=>n+(c.charCodeAt(0)>127?1:.56),0)*8>width-3))return;
  const positions=actors.map((_,i)=>({x:Math.round(240+width*(order.indexOf(i)-(actors.length-1)/2)),y:148}));
  if(reflectedRange(question))
    return {positions,mode:"echo" as const};
  const limiter=order.findIndex(i=>/\b(?:distortion|pedal|clipper|limiter)\b/i.test(actors[i].label+" "+actors[i].id));
  if(limiter>0 && limiter<order.length-1 && /\b(?:distortion pedal|hard clipping)\b/i.test(question) &&
    !/\b(?:without|bypass\w*|soft|no|avoid\w*)\b/i.test(question))
    return {positions,mode:"clip" as const,limiter};
  const adc=order.findIndex(i=>/\b(?:adc|sampler|quantizer|digitizer|analog.to.digital)\b/i.test(actors[i].label+" "+actors[i].id));
  if(adc>0 && adc<order.length-1 && /\b(?:microphone|audio|analog)\b/i.test(question) &&
    /\b(?:digital|sampling|samples|digitiz\w*)\b/i.test(question))
    return {positions,mode:"sample" as const,adc};
}
type Study=NonNullable<ReturnType<typeof studyFor>>;

// The plotted curve, sample stems and moving probe share one illustrative
// series. No invented ADC resolution, physical readings or device timing.
export function instrument(scene:Studio,i:number,study:Study,color:string,muted:string){
  const draw=pen(scene.frames[i]);
  const at=(n:number)=>42+n*33;
  const baseline=61;
  const wave=(n:number)=>Math.sin(n*Math.PI/3)*25+Math.sin(n*Math.PI/2)*7;
  const echo=(n:number)=>Math.sin(n*Math.PI*2)*(Math.exp(-((n-1)**2)*2)*32+Math.exp(-((n-9)**2)*2)*17);
  const delay=study.mode==="echo";
  const sampled=study.mode==="sample" && i>=study.adc-1;
  const digital=study.mode==="sample" && i>=study.adc;
  const clipped=study.mode==="clip" && i>=study.limiter;
  const signal=delay?echo:wave;
  const y=(n:number)=>baseline-Math.round(digital?Math.round(signal(n)/8)*8:signal(n));
  const n=delay?72:48;
  draw.line("axis",42,baseline,438,baseline,muted,1);
  const curve=Array.from({length:n+1},(_,k)=>{
    const u=k*12/n;
    return (k?"L":"M")+Math.round(at(u))+" "+(baseline-Math.round(signal(u)));
  }).join("");
  draw.path("signal-trace",curve,sampled || clipped?muted:color,sampled || clipped?1:1.8);
  if(clipped){
    // A worked example, not an assumption about the hardware's actual gain.
    const peaks=Array.from({length:n+1},(_,k)=>{
      const u=k*12/n;
      return (k?"L":"M")+Math.round(at(u))+" "+(baseline-Math.round(Math.max(-22,Math.min(22,2*wave(u)))));
    });
    draw.line("upper",42,baseline-22,438,baseline-22,muted,.75);
    draw.line("lower",42,baseline+22,438,baseline+22,muted,.75);
    draw.path("clipped",peaks.join(""),color,2);
  }
  if(sampled){
    const stems=Array.from({length:13},(_,j)=>"M"+at(j)+" "+baseline+"V"+y(j));
    draw.path("samples",stems.join(""),color,1.4);
    draw.path("levels",Array.from({length:13},(_,j)=>
      "M"+(at(j)-3)+" "+y(j)+"H"+(at(j)+3)).join(""),color,3);
  }
  if(delay){
    draw.text("emit",75,11,"Transmit",color,9);
    draw.text("return",339,11,"Echo",color,9);
    draw.path("interval","M75 17V22H339V17",muted,1);
    draw.text("meaning",245,102,"Illustration · distance = sound speed × round-trip time / 2",color,9);
    draw.line("scan",339,27,339,91,color,1.5);
    move(scene,i,{id:"scan"},t=>[at(1+8*t)-339,0]);
  }else{
    draw.text("legend-"+i,240,11,clipped?"Example · gain and hard clipping flatten peaks":
      digital?"Illustrative quantized levels":sampled?"Sample at equal intervals":"Illustrative analog waveform",color,10);
    draw.line("scan",438,24,438,98,color,1.5);
    move(scene,i,{id:"scan"},t=>[at(t*12)-438,0]);
  }
}
