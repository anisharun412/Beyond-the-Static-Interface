import {z} from "zod";
import type {ModelRun} from "@ls/simulation";
import type {Studio,Mark} from "@ls/catalog";
import {round,move} from "./art.ts";
import {bindLinks,seatGroup,routePoints,followRoute,type Links} from "./physical-links.ts";

// The provider authors geometry and the order of layers. Keys and shape
// IDs occupy distinct fields, and no model string is executed as code.
const coord=z.number().min(0).max(480);
const key=z.string().regex(/^[a-zA-Z]\w{0,19}$/);
const name=z.string().regex(/^[a-zA-Z][\w-]{0,14}$/);
const paint=z.string().regex(/^#(?:[\da-fA-F]{3}|[\da-fA-F]{6})$/);
const part=z.strictObject({
  kind:z.enum(["rect","disc","line","path","level","column","thermometer","pulse","travel","vector","flow","spin"]),
  color:paint,
  box:z.array(coord).length(4).optional(),
  path:z.string().min(1).max(300).regex(/^[MLCQZ\d.,\s]+$/).optional(),
  size:z.number().min(0).max(60).optional(),
  signal:key.optional()
});
const layer=z.strictObject({
  id:name,
  optional:z.boolean().optional(),
  dependsOn:z.array(name).max(6).optional(),
  restsOn:name.optional(),
  parts:z.array(part).min(1).max(20),
  signal:key.optional(),
  dx:z.number().min(-480).max(480).optional(),
  dy:z.number().min(-174).max(174).optional()
});
export const layers=z.array(layer).min(1).max(12);

// A layer is an atomic drawing. Dependencies also include physical supports,
// so removing a broken layer cannot leave an unsupported assembly behind.
function dependencies(group:z.infer<typeof layer>){
  return [...(group.dependsOn??[]),...(group.restsOn?[group.restsOn]:[])];
}

function checkGraph(groups:z.infer<typeof layers>){
  const pending=new Map(groups.map(g=>[g.id,dependencies(g)]));
  if(pending.size!==groups.length)throw Error("Duplicate layer");
  const done=new Set<string>();
  while(pending.size){
    const before=pending.size;
    for(const [id,refs] of pending)if(refs.every(ref=>done.has(ref))){
      done.add(id);
      pending.delete(id);
    }
    if(before===pending.size)throw Error("Missing or cyclic layer reference");
  }
}

// After the intact design has failed, try the largest safe subsets first.
// Unmarked standalone layers remain required. Instrument films have an
// independent mandatory base appended by instrumentFilm.
export function* repairLayers(source:unknown,keys:string[],baseCount:number){
  if(!Array.isArray(source) || source.length>12+baseCount)return;
  const ids=new Set<string>(),broken=new Set<string>(),optional=new Set<string>();
  const valid:z.infer<typeof layers>=[];
  for(const [i,raw] of source.entries()){
    const id=name.safeParse(raw?.id).data;
    if(!id || ids.has(id))return;
    ids.add(id);
    if(i<source.length-baseCount && (raw.optional===true || baseCount && raw.optional===undefined))
      optional.add(id);
    const group=layer.safeParse(raw).data;
    if(!group || [group.signal,...group.parts.map(p=>p.signal)].some(k=>k && !keys.includes(k)))
      broken.add(id);
    else valid.push(group);
  }
  if(!optional.size)return;
  const candidates=new Map<string,typeof valid>();
  const consider=(extra:string[])=>{
    const excluded=new Set([...broken,...extra]);
    let size;
    do{
      size=excluded.size;
      for(const g of valid)if(dependencies(g).some(k=>!ids.has(k) || excluded.has(k)))excluded.add(g.id);
    }while(size!==excluded.size);
    if(!excluded.size || [...excluded].some(id=>!optional.has(id)))return;
    const kept=valid.filter(g=>!excluded.has(g.id));
    if(kept.length>baseCount && kept.length<=12)candidates.set(kept.map(g=>g.id).join(","),kept);
  };
  consider([]);
  const choices=[...optional].filter(id=>!broken.has(id)).reverse();
  for(const [i,id] of choices.entries()){
    consider([id]);
    for(const other of choices.slice(i+1))consider([id,other]);
  }
  // Geometry and mark budgets require whole-scene validation. Cap this
  // work independently of model retries and never emit a partial result.
  yield* [...candidates.values()].sort((a,b)=>b.length-a.length).slice(0,16);
}
export const direction=z.strictObject({
  shots:z.array(z.string().regex(/^(wide|[a-zA-Z][\w-]{0,14})$/)).max(8).optional(),
  readouts:z.array(z.strictObject({signal:key,x:coord,y:z.number().min(0).max(240)})).max(6).optional()
});

export function layerSchema(keys?:string[]){
  const signal=(keys?z.enum(keys):key).optional();
  // Keep the provider schema explicit about which fields each primitive
  // requires. The local reader also understands older inherited signals.
  const base=part.omit({box:true,path:true,signal:true});
  const box=part.shape.box.unwrap();
  const primitive=z.union([
    base.extend({kind:z.enum(["rect","disc","line"]),box,signal}),
    base.extend({kind:z.enum(["level","column","thermometer","pulse","travel","vector"]),box,signal:signal.unwrap()}),
    base.extend({kind:z.literal("path"),path:part.shape.path.unwrap(),signal}),
    base.extend({kind:z.enum(["flow","spin"]),path:part.shape.path.unwrap(),signal:signal.unwrap()})
  ]);
  return z.array(layer.extend({signal,parts:z.array(primitive).min(1).max(20)})).min(1).max(12);
}

type Effect={tag:string;move?:string;dx:number;dy:number;light?:string;spin?:string;flux?:string;
  route?:{points:ReturnType<typeof routePoints>;signal:string}};

// Absolute polygon vertices give the same bounding-box pivot as SVG
// transform-box: fill-box. Bound the whole turn, including between samples.
export function sweepBox(mark:Mark){
  if(mark[0]!=="path" || /[CQ]/.test(mark[2]))throw Error("Spin needs a polygon");
  const points=mark[2].match(/(?:\d+(?:\.\d*)?|\.\d+)/g)?.map(Number);
  if(!points || points.length<4 || points.length%2)throw Error("Missing vertices");
  const xs=points.filter((_,i)=>!(i%2)),ys=points.filter((_,i)=>i%2);
  const x=(Math.min(...xs)+Math.max(...xs))/2,y=(Math.min(...ys)+Math.max(...ys))/2;
  const r=Math.max(...xs.map((a,i)=>Math.hypot(a-x,ys[i]-y)))+mark[4]/2;
  if(!Number.isFinite(r) || r<1 || x<r || y<r || x+r>480 || y+r>174)throw Error("Unsafe angular sweep");
  return {left:x-r,right:x+r,top:y-r,bottom:y+r};
}

export function degreesPerUnit(unit?:string){
  const u=unit?.trim()??"";
  return /^(°|deg|degrees?)$/i.test(u)?1:/^(rad|radians?)$/i.test(u)?180/Math.PI:0;
}

// A vessel interior painted after the liquid can hide the very signal
// being explained. Lift the fill just above a covering static panel.
// Use one order across all cues, preserving IDs, foreground details and
// intentional overlaps between moving objects.
export function revealFills(view:Studio,ids:string[]){
  const fixed=view.frames[0].filter(m=>m[0]==="rect" && !ids.includes(m[1]) &&
    view.frames.every(frame=>frame.some(p=>p[1]===m[1] && JSON.stringify(p)===JSON.stringify(m))));
  for(const id of ids){
    let after=-1;
    for(const frame of view.frames){
      const fill=frame.find(m=>m[1]===id);
      if(fill?.[0]!=="rect")continue;
      for(const panel of fixed){
        if(panel[0]!=="rect")continue;
        const w=Math.min(panel[2]+panel[4],fill[2]+fill[4])-Math.max(panel[2],fill[2]);
        const h=Math.min(panel[3]+panel[5],fill[3]+fill[5])-Math.max(panel[3],fill[3]);
        if(w>0 && h>0 && w*h>fill[4]*fill[5]*.5)
          after=Math.max(after,frame.findIndex(m=>m[1]===panel[1]));
      }
    }
    const index=view.frames[0].findIndex(m=>m[1]===id);
    if(index>=0 && after>index){
      for(const frame of view.frames){
        const [fill]=frame.splice(index,1);
        frame.splice(after,0,fill);
      }
    }
  }
}

// Apply parent translation after child motion using the same verified
// sample. No provider formula, path fragment or operation is evaluated.
export function projectLayers(scene:Studio,run:ModelRun,effects:Effect[]){
  const normalized=(key:string,i:number)=>{
      const s=run.signals.find(v=>v.key===key);
      if(!s)throw Error("Unknown signal");
      const lo=Math.min(...s.values),hi=Math.max(...s.values);
      if(hi===lo)throw Error("Stationary signal");
      return (s.values[i*run.stride]-lo)/(hi-lo);
  };
  for(const {tag,route,spin} of effects){
    if(route)followRoute(scene,"art-"+tag+"-flow",route.points,scene.frames.map((_,i)=>normalized(route.signal,i)));
    if(spin){
      const s=run.signals.find(v=>v.key===spin);
      const factor=degreesPerUnit(s?.unit);
      if(!s || !factor)throw Error("Rotation requires an angle");
      const id="art-"+tag+"-spin";
      for(const [i,frame] of scene.frames.entries()){
        const mark=frame.find(m=>m[1]===id);
        if(!mark)throw Error("Missing rotating part");
        sweepBox(mark);
        move(scene,i,{id},t=>{
          const k=Math.max(0,i-1+t)*run.stride,j=Math.floor(k);
          const angle=s.values[j]+((s.values[j+1]??s.values[j])-s.values[j])*(k-j);
          return [0,0,angle*factor];
        });
      }
    }
  }
  for(const [i,frame] of scene.frames.entries()){
    const fraction=(key:string)=>normalized(key,i);
    for(const mark of frame){
      if(!mark[1].startsWith("art-") || mark[0]==="text")continue;
      const effect=effects.find(e=>mark[1]==="art-"+e.tag || mark[1].startsWith("art-"+e.tag+"-"));
      if(!effect)continue;
      if(effect.flux && mark[0]==="line"){
        const s=run.signals.find(v=>v.key===effect.flux);
        if(!s || s.min!==0 || s.max<=0)throw Error("Power needs a zero-based range");
        // Keep a hairline for the optical axis even at zero transmission.
        mark[7]=round(.5+6.5*s.values[i*run.stride]/s.max);
      }
      if(effect.light){
        const slot=mark[0]==="path"?3:mark[0]==="circle"?5:6;
        const color=String(mark[slot]).slice(1);
        const hex=color.length===3?color.replace(/./g,c=>c+c):color;
        const intensity=effect.flux?1:.48+.52*fraction(effect.light);
        mark[slot]="#"+hex.replace(/../g,p=>Math.round(parseInt(p,16)*intensity).toString(16).padStart(2,"0"));
      }
      if(!effect.move)continue;
      const t=fraction(effect.move),dx=effect.dx*t,dy=effect.dy*t;
      if(mark[0]==="path"){
        let k=0;
        mark[2]=mark[2].replace(/(?:\d+(?:\.\d*)?|\.\d+)/g,n=>String(round(+n+(k++%2?dy:dx))));
      }else{
        mark[2]=round(mark[2]+dx);
        mark[3]=round(mark[3]+dy);
        if(mark[0]==="line"){
          mark[4]=round(mark[4]+dx);
          mark[5]=round(mark[5]+dy);
        }
      }
    }
  }
}

// Canonicalize validated fields only. No raw punctuation can introduce
// another declaration. A missing axis is a zero displacement.
export function layerCommands(input:unknown,links:Links={}){
  const groups=layers.parse(input);
  checkGraph(groups);
  bindLinks(groups,links);
  for(const group of groups)seatGroup(group,groups);
  const rows:string[]=[];
  const effects:Effect[]=[];
  const keys=new Set<string>();
  let count=0;
  for(const {id,parts,signal,dx=0,dy=0} of groups){
    // The layer signal can be a shared default for instruments. Only a
    // displacement creates rigid motion. Repeated part keys are harmless
    // when they agree with that motion.
    const translating=!!(dx||dy);
    if(translating && !signal)throw Error("Incomplete layer motion");
    if(signal)keys.add(signal);
    for(const [index,p] of parts.entries()){
      if(++count>32)throw Error("Too many shapes");
      const tag=id+"_"+index;
      const {kind,color,box,path}=p;
      const size=p.size || undefined;
      const driver=p.signal??signal;
      if(p.signal)keys.add(p.signal);
      if(kind==="spin"){
        if(!driver || !path || translating || box || /[CQ]/.test(path))throw Error("Invalid rotation");
        rows.push(["path",tag+"-spin",color,size??0,path].join(" "));
        effects.push({tag,dx:0,dy:0,spin:driver});
        continue;
      }
      if(kind==="flow"){
        if(!driver || !path || translating || box)throw Error("Expected fixed flow path and signal");
        const r=size??6,points=routePoints(path,r);
        const d=points.map(([x,y],j)=>(j?"L":"M")+x+" "+y).join(" ");
        rows.push(["path",tag+"-pipe","#47657b",r*2,d].join(" "));
        rows.push(["circle",tag+"-flow",...points[0],r,color].join(" "));
        effects.push({tag,dx:0,dy:0,route:{points,signal:driver}});
        continue;
      }
      const light=["rect","disc","line","path"].includes(kind) &&
        (!translating || p.signal && p.signal!==signal)?driver:undefined;
      if(translating || light)effects.push({tag,move:translating?signal:undefined,dx,dy,light,
        flux:kind==="line" && links.flux===light && id==="span1"?light:undefined});
      if(kind==="path"){
        if(!path)throw Error("Invalid path fields");
        rows.push(["path",tag,color,size??0,path].join(" "));
        continue;
      }
      if(!box || path)throw Error("Expected a box");
      const [x,y,w,h]=box;
      if(kind==="line" || kind==="rect"){
        rows.push([kind,tag,x,y,w,h,color,size??(kind==="line"?2:0)].join(" "));
      }else if(kind==="disc"){
        rows.push(["circle",tag,x+w/2,y+h/2,Math.min(w,h)/2,color].join(" "));
      }else{
        if(!driver)throw Error("Invalid signal binding");
        if(kind==="travel" || kind==="vector"){
          rows.push([kind,tag,x,y,w,h,size??5,color,driver].join(" "));
        }else if(kind==="pulse"){
          const radius=Math.min(w,h)/2;
          rows.push([kind,tag,x+w/2,y+h/2,size && size<radius?size:radius*.2,radius,color,driver].join(" "));
        }else{
          rows.push([kind,tag,kind==="thermometer"?x+w/2:x,y,w,h,color,driver].join(" "));
        }
      }
    }
  }
  return {drawing:rows.join(";"),effects,keys:[...keys]};
}
