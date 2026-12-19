import {z} from "zod";
import {InvalidSimulation} from "./expressions.ts";
export {InvalidSimulation};
export {directCache,runDirectCache,type CacheInput} from "./direct-cache.ts";
export {compileExpression} from "./expressions.ts";
export {modelSchema,parseModel,executeModel,formatReading,type Model,type ModelFrame,type ModelRun} from "./model.ts";

const style={
  layout:z.string().trim().min(1).max(8192).optional(),
  companionLayout:z.string().trim().min(1).max(8192).optional(),
  background:z.string().regex(/^#(?:[\da-f]{3}|[\da-f]{6})$/i).optional(),
  theme:z.enum(["midnight","paper"]).optional(),
  accent:z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
  paired:z.boolean().optional()
};
const collection={
  ...style,
  operations:z.array(z.string().trim().min(1).max(25)).min(1).max(7),
  capacity:z.number().int().min(1).max(8).optional()
};
const positive=z.number().int().min(1).max(999999);
const natural=z.number().int().min(0).max(999999);
const pose=z.tuple([z.number().min(0).max(120),z.number().min(-90).max(60)]);
export const program=z.discriminatedUnion("kind",[
  z.strictObject({kind:z.literal("stack"),...collection}),
  z.strictObject({kind:z.literal("queue"),...collection}),
  z.strictObject({kind:z.literal("tcp"),...style,start:natural,window:positive,sent:positive,ack:natural}),
  z.strictObject({kind:z.literal("uart"),...style,byte:z.number().int().min(0).max(255)}),
  z.strictObject({kind:z.literal("crank"),...style,rodRatio:z.number().min(2).max(5).optional()}),
  z.strictObject({kind:z.literal("arm"),...style,from:pose.optional(),to:pose.optional()})
]);
export type Program=z.infer<typeof program>;
export type Collection=Extract<Program,{kind:"stack"|"queue"}>;
export type Element={id:string;value:string};
export type State={
  items:Element[];step:number;caption:string;action:string;
  result?:Element;blocked?:boolean;
};

// A stable insertion identity distinguishes equal values at different positions.
// The input language describes actions only. No supplied counts or results.
export function runCollection(p:Collection):State[]{
  const stack=p.kind==="stack";
  const add=stack?"push":"enqueue",remove=stack?"pop":"dequeue";
  const items:Element[]=[];
  const states:State[]=[{items:[],step:0,action:"Ready",caption:stack?
    "Start empty. A stack removes the newest item first (LIFO).":
    "Start empty. A queue removes the oldest item first (FIFO)."}];
  for(const [index,source] of p.operations.entries()){
    const match=/^([a-z]+)(?:\s+([a-z0-9_-]{1,6})|\(\s*([a-z0-9_-]{1,6})?\s*\))?$/i.exec(source);
    const verb=match?.[1].toLowerCase(),value=match?.[2]??match?.[3];
    if(!verb || !(verb===add && value || (verb===remove || verb==="peek") && !value))
      throw new InvalidSimulation("Operation "+(index+1)+" must be "+add+" VALUE, "+remove+" or peek. Use short values up to 6 characters.");
    const state:State={step:index+1,action:value?verb+" "+value:verb,items:[],caption:""};
    if(value){
      if(items.length===p.capacity){
        state.blocked=true;
        state.caption="Full. Cannot "+verb+" "+value+". No item changes.";
      }else{
        items.push({id:"item"+state.step,value});
        state.caption=stack?"Push "+value+" onto the top.":"Enqueue "+value+" at the back.";
      }
    }else if(!items.length){
      state.blocked=true;
      state.caption="Empty. There is no item to "+verb+".";
    }else{
      const result=stack?items[items.length-1]:items[0];
      state.result=result;
      if(verb==="peek")state.caption="Peek returns "+result.value+" without removing it.";
      else{
        items.splice(stack?items.length-1:0,1);
        state.caption=(stack?"Pop":"Dequeue")+" returns "+result.value+" because it arrived "+(stack?"last.":"first.");
      }
    }
    state.items=items.slice();
    const next=items[stack?items.length-1:0];
    state.caption+=next?" "+(stack?"Top":"Front")+" is "+next.value+". Size is "+items.length+".":" Size is 0.";
    states.push(state);
  }
  return states;
}

// Fixed advertised width, byte sequence numbers without wrap or retransmission.
export function runTcp(p:Extract<Program,{kind:"tcp"}>){
  const next=p.start+p.sent;
  if(p.sent>p.window || p.ack<p.start || p.ack>next)
    throw new InvalidSimulation("Use sent <= window and start <= ack <= start + sent. Never acknowledge unsent bytes.");
  return [p.start,p.start,p.ack].map((left,index)=>{
    const cursor=index?next:p.start,right=left+p.window;
    const flight=cursor-left,available=right-cursor;
    return {left,right,cursor,flight,available,
      caption:[
        "Use a fixed "+p.window+"-byte send window. ["+left+", "+right+") includes "+left+" through "+(right-1)+".",
        "Send "+p.sent+" bytes. The next sequence number is "+cursor+". Sending alone leaves the window edges unchanged.",
        "ACK "+p.ack+" retires "+(left-p.start)+" bytes. Both edges advance by that amount to ["+left+", "+right+"). "+flight+" bytes remain in flight."
      ][index]};
  });
}

export function uartBits(byte:number){
  // 8N1, idle high. Index 0 is start, 1..8 are data, 9 is stop.
  return [0,...Array.from({length:8},(_,j)=>(byte>>j)&1),1];
}

export type XY=[number,number];
export const radians=(degrees:number)=>degrees*Math.PI/180;
export const polar=(origin:XY,r:number,a:number):XY=>[origin[0]+r*Math.cos(radians(a)),origin[1]-r*Math.sin(radians(a))];
export function slider(angle:number,ratio:number){
  const radius=41,rod=ratio*radius;
  const pin=polar([112,120],radius,angle);
  const x=pin[0]+Math.sqrt(rod**2-(pin[1]-120)**2);
  return {pin,x,travel:112+radius+rod-x,rodAngle:Math.asin((120-pin[1])/rod)*180/Math.PI};
}
export function arm(p:Extract<Program,{kind:"arm"}>,t:number){
  const from=p.from??[100,-45],to=p.to??[28,12];
  const shoulder=from[0]+(to[0]-from[0])*t,elbow=from[1]+(to[1]-from[1])*t;
  const joint=polar([210,193],84,shoulder);
  return {shoulder,elbow,joint,tip:polar(joint,62,shoulder+elbow)};
}

// Plain data for the drawing guest. The broker regenerates this projection
// from the input and never accepts state or output values back from the guest.
export const uartPhases=[0,2,4,6,8,9];
export function simulationFrames(p:Program){
  if(p.kind==="stack" || p.kind==="queue"){
    const states=runCollection(p);
    const span=p.capacity??Math.max(1,...states.map(s=>s.items.length));
    return states.map(s=>({
      span,items:s.items,size:s.items.length,op:s.step,action:s.action,
      result:s.blocked?"blocked":s.result?.value??(s.step?"added":"ready"),
      ...(p.capacity && {capacity:p.capacity,free:p.capacity-s.items.length})
    }));
  }
  if(p.kind==="tcp")return runTcp(p).map(({caption,...s})=>({
    ...s,window:p.window,free:s.available,next:s.cursor,interval:"["+s.left+", "+s.right+")"
  }));
  if(p.kind==="uart"){
    const bits=uartBits(p.byte);
    return uartPhases.map(k=>({bits,k,tx:bits[k],sent:Math.min(k,8),byte:p.byte}));
  }
  if(p.kind==="crank")return Array.from({length:4},(_,i)=>{
    const angle=90*(i+1),ratio=p.rodRatio??3;
    return {angle,ratio,travel:Math.round(slider(angle,ratio).travel/82*10000)/100};
  });
  return Array.from({length:3},(_,i)=>{
    const t=(i+1)/3,progress=t*t*(3-2*t);
    const {shoulder,elbow}=arm(p,progress);
    return {shoulder:Math.round(shoulder*100)/100,elbow:Math.round(elbow*100)/100,
      progress:Math.round(progress*10000)/100};
  });
}
export type SimulationFrame=ReturnType<typeof simulationFrames>[number];
