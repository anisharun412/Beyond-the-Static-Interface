import {z} from "zod";
import {luminance,studioProps,type Studio} from "@ls/catalog";
import {InvalidSimulation,simulationFrames,slider,type Program,type SimulationFrame} from "@ls/simulation";
import {drawing,move,pen} from "./art.ts";
import {auditRig,projectRig} from "./projection.ts";

const x=z.number().min(0).max(480),y=z.number().min(0).max(240);
const color=z.string().regex(/^#(?:[a-f\d]{3}|[a-f\d]{6})$/i).nullable();
const key=z.string().regex(/^[A-Za-z][\w-]{0,26}$/);
const binding=z.union([
  z.tuple([z.literal("bind"),key,x,y,z.number().min(10).max(36),color]),
  z.tuple([z.literal("bar"),key,x,y,z.number().min(10).max(480),z.number().min(3).max(120),color]),
  z.tuple([z.literal("rig"),x,y,z.number().min(.5).max(2)]),
  z.tuple([z.literal("follow"),key,key]),
  z.tuple([z.literal("drive"),key,key,z.number().min(-480).max(480),
    z.number().min(-240).max(240),z.number().min(-720).max(720)])
]);
const guest=z.strictObject({
  frames:z.array(z.array(studioProps.shape.frames.element.element).max(60)).min(2).max(8),
  tracks:studioProps.shape.tracks,
  ports:z.array(z.array(binding).min(1).max(40)).min(2).max(8)
});
type Port=z.infer<typeof binding>;
type Guest=z.infer<typeof guest>;
export function placeArtwork(view:Studio,output:unknown){
  const parsed=guest.safeParse(output);
  if(!parsed.success)fail("Check simulation layout at "+parsed.error.issues[0].path.join(".")+". Use exact helper arguments and hex colors.");
  const g=parsed.data;
  if(g.frames.length!==view.frames.length || g.ports.length!==view.frames.length)fail("Use all steps.");
  artwork(view,g);
  return g.ports;
}
const rgb=(c:string)=>c.length===4?"#"+c.slice(1).replace(/./g,s=>s+s):c;
function fail(message:string):never{throw new InvalidSimulation(message);}
const names=new Map(Object.entries({
  size:"Size",op:"Operations",free:"Free",capacity:"Capacity",result:"Result",action:"Action",
  interval:"Window",flight:"In flight",next:"Next byte",window:"Width",left:"Left",right:"Right",
  tx:"TX",sent:"Data bits sent",byte:"Byte",angle:"End angle",ratio:"Rod / radius",
  travel:"End travel",shoulder:"End shoulder",elbow:"End elbow",progress:"End progress"
}));
function field(state:SimulationFrame,key:string){
  const role=key==="free" && "flight" in state?"Available":names.get(key);
  if(!role || !Object.hasOwn(state,key))fail("Unknown readout "+key+". Bind a named field available on this system.");
  const value:unknown=Reflect.get(state,key);
  if(typeof value!=="number" && typeof value!=="string")fail("Only scalar values can be bound.");
  const unit=["travel","progress"].includes(key)?"%":["angle","shoulder","elbow"].includes(key)?"°":"";
  return {role,value:String(value)+unit};
}

function fraction(state:SimulationFrame,key:string){
  if("items" in state && state.capacity && (key==="size" || key==="free"))return state[key]!/state.capacity;
  if("window" in state && (key==="flight" || key==="free"))return state[key]/state.window;
  if("bits" in state && key==="sent")return state.sent/8;
  if("travel" in state && key==="travel")return state.travel/100;
  if("progress" in state && key==="progress")return state.progress/100;
  fail("No defined scale for "+key+". Use a named readout instead of a bar.");
}

// The guest owns only its artwork. Even a forged track that names a future
// system mark cannot translate, shrink or hide a computed value.
function artwork(scene:Studio,g:Guest){
  const art=(id:string)=>"art-"+id;
  for(const [i,frame] of g.frames.entries()){
    for(const m of frame){
      if(m[0]==="text")fail("Use bind for all text in simulation layouts. No text or readout calls.");
      m[1]=art(m[1]);
      scene.frames[i].push(m);
    }
  }
  for(const track of g.tracks??[]){
    const t="id" in track?{...track,id:art(track.id)}:{...track,members:track.members.map(art)};
    (scene.tracks??=[]).push(t);
  }
}

function requireBindings(s:SimulationFrame,ports:Port[],secondary:boolean){
  const keys=new Set<string>();
  for(const port of ports){
    const id=port[0]==="rig"?"rig":port[0]+":"+port[1];
    if(keys.has(id))fail("Duplicate "+id+". Bind each role once per view.");
    keys.add(id);
  }
  const many=(prefix:string,n:number)=>Array.from({length:n},(_,j)=>prefix+j);
  let required:string[];
  if("items" in s)required=secondary?["size"]:["size","result",...many("slot",s.span)];
  else if("bits" in s)required=secondary?["tx","sent"]:["tx",...many("bit",10)];
  else if("flight" in s)required=secondary?["flight","free"]:["interval","next","flight","free"];
  else{
    if(!secondary && !keys.has("rig"))fail("Use rig(x,y,scale) to place the computed mechanism.");
    required=secondary?("travel" in s?["angle","travel"]:["shoulder","elbow"]):[];
  }
  const missing=required.filter(k=>!keys.has("bind:"+k));
  if(missing.length)fail("Use bind on every step for "+missing.join(", ")+". Include unoccupied slots.");
}

// A drive maps a physical fraction to the author's displacement and rotation.
// Discrete readings tween only the pointer. Their labels remain exact.
function drive(view:Studio,i:number,states:SimulationFrame[],port:Extract<Port,["drive",...unknown[]]>){
  const [,name,key,dx,dy,angle]=port,id="art-"+name;
  const state=states[i];
  if(!view.frames[i].some(m=>m[1]===id) ||
    view.tracks?.some(t=>t.frame===i && ("id" in t?t.id===id:t.members.includes(id))))
    fail("Use drive on one existing art mark with no other motion.");
  move(view,i,{id},t=>{
    const u=(i+t)/states.length;
    let level:number;
    if("ratio" in state && key==="travel")level=slider(u*360,state.ratio).travel/82;
    else if("progress" in state && key==="progress")level=u*u*(3-2*u);
    else{
      const previous=fraction(states[Math.max(0,i-1)],key);
      level=previous+(fraction(state,key)-previous)*t*t*(3-2*t);
    }
    return [dx*level,dy*level,angle*level];
  });
}

function resolveFrame(view:Studio,i:number,states:SimulationFrame[],ports:Port[],accent:string,ink:string){
  const state=states[i];
  const a=pen(view.frames[i]);
  for(const port of ports){
    if(port[0]==="rig" || port[0]==="follow")continue;
    if(port[0]==="drive"){
      drive(view,i,states,port);
      continue;
    }
    if(port[0]==="bar"){
      const [,name,x,y,w,h,c]=port;
      const ratio=fraction(state,name);
      if(x+w>480 || y+h>240)fail("Place the full meter within the canvas.");
      const id="bar-"+name;
      // Empty has zero area. Avoid a nonzero minimum that fabricates data.
      if(ratio>0)view.frames[i].push(["rect",id,x,y,w*ratio,h,c??accent,0]);
      continue;
    }
    const [,name,x,y,size,c]=port;
    if("items" in state && /^slot[0-7]$/.test(name)){
      const j=Number(name.slice(4)),item=state.items[j];
      if(j>=state.span)fail("Only bind slots 0 through state.span - 1.");
      a.text(name,x,y-size*.55-7,"#"+(j+1),ink,10);
      if(item)a.text(item.id+"v",x,y,item.value,c??accent,size);
      else a.text("empty"+j,x,y,"—",ink,size);
    }else if("bits" in state && /^bit\d$/.test(name)){
      const j=Number(name.slice(3));
      a.text("label"+j,x,y-size*.55-7,j===0?"Start":j===9?"Stop":"D"+(j-1),ink,10);
      a.text(name,x,y,String(state.bits[j]),j===state.k?accent:c??ink,size);
      if(j===state.k)a.line("sample",x-8,y+size*.6+3,x+8,y+size*.6+3,accent,3);
    }else{
      const {role,value}=field(state,name);
      a.value(name,x,y,role,value,c??ink,size);
    }
  }
}

// Verify actual outgoing tuples against a fresh execution, independently of
// the guest's input copy. Reordering art must never move a label to a new id.
export function auditBindings(p:Program,view:Studio,secondary:boolean,placements:Port[][]){
  const states=simulationFrames(p);
  if(states.length!==view.frames.length)fail("Missing simulated step.");
  for(const [i,state] of states.entries()){
    const marks=new Map(view.frames[i].map(m=>[m[1],m]));
    const near=(a:number,b:number)=>Math.abs(a-b)<.011;
    for(const port of placements[i]){
      if(port[0]==="rig")auditRig(p,view,i,port);
      if(port[0]==="bar"){
        const [,name,x,y,w,h]=port;
        const ratio=fraction(state,name),m=marks.get("bar-"+name);
        const matches=ratio===0?m===undefined:m?.[0]==="rect" && m[2]===x && m[3]===y &&
          m[5]===h && Math.abs(m[4]/w-ratio)<1e-10;
        if(!matches)fail("Incorrect meter "+name+".");
        continue;
      }
      if(port[0]!=="bind")continue;
      const [,key,x,y]=port;
      const slot=/^slot[0-7]$/.test(key)?Number(key.slice(4)):undefined;
      const item=slot!==undefined && "items" in state?state.items[slot]:undefined;
      const id=slot===undefined?key:item?item.id+"v":"empty"+slot;
      const label=marks.get(id);
      if(label?.[0]!=="text" || !near(label[2],x) || !near(label[3],y))
        fail("Label no longer matches its binding "+key+".");
    }
    const expect=(id:string,value:string)=>{
      const m=marks.get(id);
      if(m?.[0]!=="text" || m[4]!==value)fail("Incorrect computed label "+id+".");
    };
    for(const [id,m] of marks){
      if(m[0]==="text" && m[7]){
        const {role,value}=field(state,id);
        expect(id,role+" "+value);
      }
    }
    if("items" in state){
      expect("size","Size "+state.size);
      if(!secondary){
        expect("result","Result "+state.result);
        for(let j=0;j<state.span;j++){
          const item=state.items[j];
          expect("slot"+j,"#"+(j+1));
          if(item)expect(item.id+"v",item.value);
          else expect("empty"+j,"—");
        }
      }
    }else if("bits" in state){
      expect("tx","TX "+state.tx);
      if(!secondary)state.bits.forEach((bit,j)=>expect("bit"+j,String(bit)));
    }else if("flight" in state){
      expect("flight","In flight "+state.flight);
      expect("free","Available "+state.free);
      if(!secondary)expect("interval","Window "+state.interval);
    }
  }
}

export function bindLayouts(p:Program,basis:Studio[],output:unknown):Studio[]{
  if(!Array.isArray(output) || output.length!==2)
    fail("Simulation drawing failed. Use short bare JS with defined helpers only. Keep each view under 16 KiB.");
  const states=simulationFrames(p);
  return basis.map((source,j)=>{
    if(!(j?p.companionLayout:p.layout))return source;
    const view=drawing(source.title,source.steps,p.background??source.background);
    const light=luminance(rgb(view.background))>.179;
    const ink=light?"#112039":"#eff8ff";
    const accent=p.accent??(light?"#006e77":"#52e3cc");
    const placements=placeArtwork(view,output[j]);
    const origin=placements[0].find(t=>t[0]==="rig");
    for(const [i,ports] of placements.entries()){
      requireBindings(states[i],ports,j===1);
      const rig=ports.find(t=>t[0]==="rig");
      const follows=ports.filter(t=>t[0]==="follow");
      if(rig){
        if(j || (p.kind!=="arm" && p.kind!=="crank"))fail("Only place a rig on the main arm or crank view.");
        if(!origin || rig.some((v,k)=>v!==origin[k]))fail("Keep rig position and scale fixed between steps.");
        projectRig(view,source,i,rig,follows,ink,accent);
      }else if(follows.length)fail("Use follow with a rig.");
      resolveFrame(view,i,states,ports,accent,ink);
    }
    auditBindings(p,view,j===1,placements);
    return view;
  });
}
