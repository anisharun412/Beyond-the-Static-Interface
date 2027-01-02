// Match marks by identity, never by the order in which a program drew them.
// The stage owns time, so pause, seek and reduced motion use the same sample.
type Shape = [string,string,...(number|string)[]];
// Jointed films use the full narrated interval for travel, like the
// rotation track. Keep the initial reveal and legacy drawings unchanged.
export const storyTime=(progress:number)=>Math.max(0,Math.min(1,(progress-.08)/.66));
export function drawingTime(frame:Shape[],index:number,entrance:number,progress:number){
  if(index>0 && frame.some(m=>m[1].startsWith("take-")) && frame.some(m=>m[1].startsWith("story-")))
    return storyTime(progress);
  return index>0 && frame.some(m=>m[0]==="circle" && m[1]==="art-pin-0" ||
    m[0]==="line" && m[1]==="art-transmitted-flow")?progress:entrance;
}
// Guest-defined curves are sampled before commit. Replay only interpolates
// numbers. A seek is independent of frame rate and all earlier renders.
export function sampleMotion(points:number[][],progress:number){
  const u=Math.max(0,Math.min(1,progress))*(points.length-1);
  const i=Math.min(points.length-2,Math.floor(u));
  return points[i].map((v,j)=>v+(points[i+1][j]-v)*(u-i));
}

function blendColor(a:string,b:string,t:number){
  const full=(s:string)=>s.length===4?s.slice(1).replace(/./g,c=>c+c):s.slice(1);
  const start=full(a),end=full(b);
  return "#"+[0,2,4].map(i=>{
    const x=parseInt(start.slice(i,i+2),16),y=parseInt(end.slice(i,i+2),16);
    return Math.round(x+(y-x)*t).toString(16).padStart(2,"0");
  }).join("");
}

// Interpolate compatible outlines, including curves. Arc flags are discrete,
// so different arcs and incompatible outlines use a crossfade instead.
function blendPath(a:string,b:string,t:number){
  const token=/[A-Za-z]|[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g;
  const left=a.match(token),right=b.match(token);
  if(!left || !right || left.length!==right.length || /a/i.test(a+b))return;
  const parts=[];
  for(const [i,value] of right.entries()){
    if(left[i]===value)parts.push(value);
    else if(!Number.isFinite(+left[i]) || !Number.isFinite(+value))return;
    else parts.push(String(+left[i]+(+value- +left[i])*t));
  }
  return parts.join(" ");
}

function profile(frame:Shape[]){
  return frame.some(m=>m[0]==="text" && m[1].startsWith("take-") && /\/\s*Profile$/.test(String(m[4])));
}

// First return to the previous front projection, then perform any newly
// requested transformation. A direct dissolve would hide the actual action.
export function sampleStudio<T extends Shape>(frames:T[][],index:number,progress:number){
  const frame=frames[index],before=frames[index-1]??[];
  if(index>1 && progress<1 && profile(before) && !profile(frame) && frame.some(m=>m[1].startsWith("story-"))){
    let prior=index-2;
    while(prior>0 && profile(frames[prior]))prior--;
    const original=new Map(frames[prior].map(m=>[m[1],m]));
    const front=frame.map(m=>m[1].startsWith("story-")?original.get(m[1])??m:m);
    return progress<.42?sampleDrawing(before,front,progress/.42):sampleDrawing(front,frame,(progress-.42)/.58);
  }
  return sampleDrawing(before,frame,progress);
}

// The visible readout and the native selection must use the same tween.
export function sliderPosition(layers:{mark:Shape;departing:boolean}[]){
  // A swept span begins at the left edge and ends exactly at the contact.
  // Read its actual painted coordinates, including rounding and easing.
  const path=(id:string)=>{
    const mark=layers.find(l=>!l.departing && l.mark[0]==="path" && l.mark[1]==="story-"+id)?.mark;
    return typeof mark?.[2]==="string"?mark[2].match(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g)?.map(Number):undefined;
  };
  const rail=path("rail"),span=path("sweptLength");
  const position=span && rail && rail[2]>rail[0]?(span[2]-rail[0])/(rail[2]-rail[0]):undefined;
  return position!=null && position>=0 && position<=1?position:undefined;
}

export function sampleDrawing<T extends Shape>(before:T[],after:T[],progress:number) {
  const p=Math.max(0,Math.min(1,progress));
  const t=p*p*(3-2*p);
  const prior=new Map(before.map(m=>[m[1],m]));
  const layers:{mark:T;opacity:number;departing:boolean}[]=[];
  for(const mark of after){
    const old=prior.get(mark[1]);
    prior.delete(mark[1]);
    if(!old || t===1){
      layers.push({mark,opacity:old?1:t,departing:false});
      continue;
    }
    const path=mark[0]==="path" && old[0]==="path" && old[2]!==mark[2]
      ? blendPath(String(old[2]),String(mark[2]),t):undefined;
    if(old[0]!==mark[0] || (mark[0]==="path" && ((!path && old[2]!==mark[2]) || Boolean(old[4])!==Boolean(mark[4]))) ||
       (mark[0]==="text" && old[4]!==mark[4])){
      layers.push({mark:old,opacity:1-t,departing:true},{mark,opacity:t,departing:false});
      continue;
    }
    const sample=mark.map((value,i)=>{
      const from=old[i];
      if(i===2 && path)return path;
      if(value===from)return value;
      if(typeof from==="number" && typeof value==="number")return from+(value-from)*t;
      if(typeof from==="string" && typeof value==="string" && value.startsWith("#"))
        return blendColor(from,value,t);
      return value;
    }) as T;
    layers.push({mark:sample,opacity:1,departing:false});
  }
  if(t<1)for(const mark of prior.values())layers.push({mark,opacity:1-t,departing:true});
  return layers;
}
