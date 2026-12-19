import {describeGuest} from "@ls/component-guest";
import {executeModel,parseModel,program,simulationFrames,type SimulationFrame,type ModelFrame} from "@ls/simulation";

export async function drawModel(input:unknown){
  const p=parseModel(input);
  const {frames}=executeModel(p);
  const views=[];
  for(const draw of [p.layout,p.companionLayout]){
    views.push(draw?await drawFrames(draw,frames.length,frames):null);
  }
  return views;
}

export async function drawSimulation(input:unknown){
  const parsed=program.safeParse(input);
  if(!parsed.success)return;
  const p=parsed.data;
  if(!p.layout && !p.companionLayout)return;
  const states=simulationFrames(p);
  const views=[];
  for(const draw of [p.layout,p.companionLayout]){
    views.push(draw?await drawFrames(draw,states.length,states):null);
  }
  return views;
}

// The program runs only in the isolated component guest. Neither the worker
// nor the WebView evaluates it as native JavaScript.
export async function drawFrames(draw:unknown, count:unknown, states?:SimulationFrame[]|ModelFrame[]) {
  if(typeof draw!=="string" || !draw.trim() || typeof count!=="number" ||
      !Number.isInteger(count) || count<2 || count>8)throw Error("Invalid drawing input");
  const bindings=states?`
    const state=JSON.parse(props.states)[i];
    const bind=(key,x,y,size=14,color=null)=>ports[i].push(["bind",key,x,y,size,color]);
    const bar=(key,x,y,w,h,color=null)=>ports[i].push(["bar",key,x,y,w,h,color]);
    const rig=(x,y,scale=1)=>{
      ports[i].push(["rig",x,y,scale]);
      return {x:x+(state.ratio||0)*41*scale,y,shaftX:x,shaftY:y,radius:41*scale};
    };
    const follow=(id,key)=>ports[i].push(["follow",String(id),key]);
    const drive=(id,key,dx,dy,angle=0)=>ports[i].push(["drive",String(id),key,dx,dy,angle]);
  `:"";
  const source=String.raw`({props})=>{const tracks=[],ports=[];const frames=Array.from({length:${count}},(_,i)=>{
    const n=${count}, out=[];
    ports.push([]);
    ${bindings}
    const round=v=>Math.round(v*1000)/1000;
    const rect=(id,x,y,w,h,c,r=0)=>out.push(["rect",String(id),x,y,w,h,c,r]);
    const circle=(id,x,y,r,c)=>out.push(["circle",String(id),x,y,r,c]);
    const text=(id,x,y,value,c,size=12)=>out.push(["text",String(id),x,y,String(value),c,size]);
    const readout=(id,x,y,role,value,c,size=12)=>out.push(["text",String(id),x,y,String(role)+" "+value,c,size,String(role)]);
    const line=(id,x,y,a,b,c,w=2)=>out.push(["line",String(id),x,y,a,b,c,w]);
    const path=(id,d,c,w=0)=>{
      if(typeof d==="string" && d.length<=16384){
        d=d.replace(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?/g,(v,j)=>
          (j && /[\d.]/.test(d[j-1])?" ":"")+round(Number(v)));
      }
      out.push(["path",String(id),d,c,w]);
    };
    // Uniform parameter samples keep the curve compatible between cues.
    // Changing the independent variable or the projection is up to the author.
    const plot=(id,fn,c,w=2)=>{
      const d=Array.from({length:33},(_,k)=>{
        const [x,y]=fn(k/32);
        if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>480||y<0||y>240)
          throw Error("Plot outside canvas");
        return (k?"L":"M")+round(x)+" "+round(y);
      }).join("");
      path(id,d,c,w);
    };
    const animate=(target,fn)=>{
      const points=Array.from({length:13},(_,k)=>{
        const [x=0,y=0,a=0,s=1,o=1]=fn(k/12);
        return [x,y,a,s,o].map(round);
      });
      tracks.push({frame:i,...target,points});
    };
    const motion=(id,fn)=>animate({id:String(id)},fn);
    const groupMotion=(members,cx,cy,fn)=>animate({members,pivot:[cx,cy]},fn);
    (()=>{
      ${draw}
    })();
    return out.map(row=>row.map(v=>typeof v==="number"?round(v):v));
  });return {frames,...(tracks.length?{tracks}:{}),${states?"ports":""}}}`;
  return describeGuest(source,states?{states:JSON.stringify(states)}:{},"focus");
}
