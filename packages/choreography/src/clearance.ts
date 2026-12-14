import type { Rect } from "@ls/protocol";
import type { Item, Pose, Track } from "./compile.ts";

// Two rectangles moving with the same monotone progress intersect iff all
// four strict edge inequalities hold over a common interval of that progress.
export function crossing(a:Rect,b:Rect,c:Rect,d:Rect) {
  let lo=0,hi=1;
  for (const [start,end] of [
    [a.x+a.w-c.x,b.x+b.w-d.x],[c.x+c.w-a.x,d.x+d.w-b.x],
    [a.y+a.h-c.y,b.y+b.h-d.y],[c.y+c.h-a.y,d.y+d.h-b.y],
  ]) {
    if(start<=0 && end<=0)return false;
    if(start<=0)lo=Math.max(lo,start/(start-end));
    if(end<=0)hi=Math.min(hi,start/(start-end));
  }
  return lo<hi;
}

function inset(r:Pose,k:number):Pose {
  return {...r,x:r.x+r.w*(1-k)/2,y:r.y+r.h*(1-k)/2,w:r.w*k,h:r.h*k};
}
function sweep({from:a,to:b}:Track<Item>):Rect {
  const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);
  return {x,y,w:Math.max(a.x+a.w,b.x+b.w)-x,h:Math.max(a.y+a.h,b.y+b.h)-y};
}
const overlap=(a:Rect,b:Rect)=>crossing(a,a,b,b);
function bend({from:a,to:b}:Track<Item>,side:number) {
  const u=inset(a,.22),v=inset(b,.22);
  const dx=b.x+b.w/2-a.x-a.w/2,dy=b.y+b.h/2-a.y-a.h/2;
  const mid={...u,x:(u.x+v.x)/2,y:(u.y+v.y)/2,w:(u.w+v.w)/2,h:(u.h+v.h)/2};
  if(Math.abs(dx)>=Math.abs(dy))mid.y+=Math.sign(dx)*side*mid.h;
  else mid.x+=Math.sign(dy)*side*mid.w;
  return [a,u,mid,v,b];
}

export function routeChanges(tracks:Track<Item>[],viewport:{w:number;h:number},reduced:boolean) {
  const kept=tracks.filter(t=>t.previous && t.verb!=="contract");
  const entering=tracks.filter(t=>t.verb==="materialize");
  const leaving=tracks.filter(t=>t.verb==="contract");
  const moving=(t:Track<Item>)=>(["x","y","w","h"] as const).some(k=>t.from[k]!==t.to[k]);
  const bounds=kept.map(sweep);
  const group=kept.filter((t,i)=>moving(t) && bounds.some((b,j)=>i!==j && overlap(bounds[i],b)));
  const walls=kept.flatMap((t,i)=>group.includes(t)?[]:[bounds[i]]);
  if(group.length) {
    const duration=Math.max(...group.map(t=>t.duration));
    // First try synchronized direct travel. Then try opposing passing lanes.
    let chosen:Pose[][]|undefined;
    for(const side of reduced?[0]:[0,1,-1]){
      const paths=group.map(t=>side?bend(t,side):[t.from,t.to]);
      if(paths.every((path,i)=>path.slice(1).every((end,j)=>{
        const start=path[j];
        return end.x>=0 && end.y>=0 && end.x+end.w<=viewport.w && end.y+end.h<=viewport.h &&
          !walls.some(w=>crossing(start,end,w,w)) &&
          paths.slice(0,i).every(other=>!crossing(start,end,other[j],other[j+1]));
      }))) {chosen=paths;break;}
    }
    group.forEach((t,i)=>{
      t.duration=duration;
      // With no safe lane, reposition only while transparent.
      t.route=chosen?.[i] ?? [t.from,{...t.from,opacity:0},{...t.to,opacity:0},t.to];
    });
  }
  const occupied=kept.map((t,i)=>t.route?
    t.route.slice(1).map((to,k)=>sweep({...t,from:t.route![k],to})):[bounds[i]]);
  // Clear departing slots before moving through them. New nodes reveal
  // inside their own slot if travel from the cause would obscure it.
  let clear=0;
  for(const t of leaving){
    if(occupied.some(path=>path.some(b=>overlap(b,sweep(t)))) || leaving.length>1)
      t.route=[t.from,{...inset(t.from,reduced?1:.84),opacity:0},t.to];
    if(occupied.some(path=>path.some(b=>overlap(b,t.from))))clear=Math.max(clear,t.duration);
  }
  if(clear)for(const t of kept)if(moving(t))t.start+=clear;
  for(const t of entering){
    const box=sweep(t);
    if(occupied.some(path=>path.some(b=>overlap(b,box))) ||
       entering.some(o=>o!==t && overlap(sweep(o),box)) || leaving.length) {
      t.route=[t.from,{...inset(t.to,reduced?1:.82),opacity:0},t.to];
    }
    for(const o of leaving)if(overlap(sweep(o),t.to))t.start=Math.max(t.start,o.duration);
    occupied.forEach((path,i)=>{
      if(path.some(b=>overlap(b,t.to))) t.start=Math.max(t.start,kept[i].start+kept[i].duration);
    });
  }
}
