import type { Stage } from "@ls/catalog";
import { crossing, frontiers } from "@ls/choreography";
import {waterRole,type Design} from "./stageDesign.ts";

type Cue=Stage["cues"][number];
type Point={x:number;y:number};
export const clamp=(x:number)=>Math.min(1,Math.max(0,x));
export const ease=(x:number)=>clamp(x)**2*(3-2*clamp(x));

export function foreground(hex:string) {
  const full=hex.length===4?hex.slice(1).replace(/./g,c=>c+c):hex.slice(1);
  const luminance=[.2126,.7152,.0722].reduce((sum,k,i)=>{
    const v=parseInt(full.slice(2*i,2*i+2),16)/255;
    return sum+k*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  },0);
  return luminance>.179?"#080e14":"#ffffff";
}

// Fit the current cast, leaving gutters for transfers. Retain readable
// dimensions on cramped displays and allow scrolling instead of shrinking text.
export function compose(cue:Cue,width:number,height:number,labelHeight=36,links=cue.routes) {
  if(cue.structure)return arrange(cue,width,height,labelHeight,links);
  const columns=Math.max(...cue.rows.map(row=>row.length));
  const w=Math.max(width,columns*(width<580 ? 112 : 172));
  const extra=Math.max(0,labelHeight-36);
  const h=Math.max(height,cue.rows.length*(148+extra));
  const size=Math.min(174,h/cue.rows.length-78-extra,w/columns*.49);
  const points=new Map<string,Point>();
  cue.rows.forEach((row,j)=>row.forEach((id,i)=>{
    if (id!=="-") points.set(id,{x:w*(i+.5)/row.length,y:h*(j+.5)/cue.rows.length-12-extra/2});
  }));
  return {points,w,h,size,cell:w/columns,labelHeight};
}

// Only a complete, unambiguous directed ring can override a process layout.
// Keep the stored structure, actor IDs and cue membership intact.
function cycleOrder(ids:string[],edges:NonNullable<Cue["routes"]>){
  const next=new Map<string,string>();
  for(const {from,to} of edges){
    if(next.has(from) && next.get(from)!==to)return;
    next.set(from,to);
  }
  const visited=new Set<string>();
  let id:string|undefined=ids[0];
  while(id && !visited.has(id)){
    visited.add(id);
    id=next.get(id);
  }
  if(id===ids[0] && visited.size===ids.length)return [...visited];
}

export function displayStage(stage:Stage):Stage {
  if(stage.structure!=="process" || stage.actors.length<3)return stage;
  const ids=stage.actors.map(a=>a.id);
  if(!stage.cues.every(c=>c.rows.flat().length===ids.length))return stage;
  const order=cycleOrder(ids,stage.cues.flatMap(c=>c.routes??[]));
  if(!order)return stage;
  return {...stage,structure:"cycle",cues:stage.cues.map(c=>({...c,structure:"cycle",rows:[order]}))};
}

// Give a hydrologic loop altitude. The same positions drive the live board
// and the off-screen critic. Fall back to the ring for dense or partial casts.
export function composeStage(stage:Stage,design:Design,cue:Cue,width:number,height:number,labelHeight:number,links:Cue["routes"]){
  if(stage.cinema){
    // Reserve camera travel without sacrificing minimum label or hit sizes.
    const cols=Math.max(...cue.rows.map(r=>r.length)),rows=cue.rows.length;
    const w=Math.max(width,cols*120+24),h=Math.max(height,rows*(labelHeight+96)+20);
    const cell=Math.max(120,w*.8/cols),step=Math.max(labelHeight+96,h*.82/rows);
    const size=Math.min(238,cell*.71,step-labelHeight-22);
    const points=new Map<string,Point>();
    cue.rows.forEach((row,j)=>row.forEach((id,i)=>{
      if(id!=="-")points.set(id,{x:w/2+cell*cols*((i+.5)/row.length-.5),
        y:h/2+step*(j+.5-rows/2)-labelHeight/2});
    }));
    return {w,h,cell,size,points,labelHeight};
  }
  const ids=cue.rows.flat();
  // A source such as sunlight can supply energy without being part of the
  // material loop. Place a fully understood cast by role without rewiring it.
  if(design?.name==="watershed" && ids.length===stage.actors.length && ids.length<=6){
    const slots:Record<string,[number,number]>={
      sun:[.11,.21],water:[.15,.68],air:[.36,.24],vapor:[.36,.24],
      cloud:[.66,.22],rain:[.86,.59],river:[.53,.68]
    };
    const cast=stage.actors.map(a=>({id:a.id,slot:slots[waterRole(a)??""]}));
    if(cast.every(a=>Array.isArray(a.slot)) && cast.some(a=>a.slot===slots.water)){
      const cell=width<700?126:174;
      const size=Math.min(108,Math.max(62,width*.13),Math.max(62,height*.26));
      const w=Math.max(width,cell*4.25), h=Math.max(height,(size+labelHeight+14)*2.65);
      const top=size/2+12, bottom=h-size/2-labelHeight-10;
      const points=new Map(cast.map(({id,slot:[u,v]})=>[id,{
        x:Math.max(cell/2,Math.min(w-cell/2,w*u)),y:Math.max(top,Math.min(bottom,h*v))
      }]));
      const overlap=[...points.values()].some((p,i,all)=>all.slice(i+1).some(q=>
        Math.abs(p.x-q.x)<cell && Math.abs(p.y-q.y)<size+labelHeight+8));
      if(!overlap && (width>=700 || design.hasSun))return {points,w,h,size,cell,labelHeight};
    }
  }
  const order=design?.name==="watershed" && width>=310 && height>=250 &&
    ids.length>=3 && ids.length<=5 && ids.length===stage.actors.length && cycleOrder(ids,links??[]);
  if(!order)return compose(cue,width,height,labelHeight,links);
  const first=order.findIndex(id=>waterRole(stage.actors.find(a=>a.id===id)!)==="water");
  const cast=first<0?order:order.slice(first).concat(order.slice(0,first));
  const slots=width<700?(cast.length===3?[[.2,.68],[.47,.18],[.79,.55]]:
    cast.length===4?[[.21,.68],[.25,.2],[.74,.2],[.79,.68]]:
    [[.21,.72],[.22,.19],[.72,.14],[.79,.45],[.57,.75]]):
    cast.length===3?[[.17,.68],[.47,.19],[.83,.54]]:
    cast.length===4?[[.16,.68],[.32,.21],[.64,.21],[.84,.64]]:
    [[.14,.68],[.28,.21],[.59,.21],[.85,.5],[.54,.72]];
  const size=Math.min(108,Math.max(62,width*.16),height*.33,(height-labelHeight*2-36)*.44);
  const points=new Map(cast.map((id,i)=>[id,{x:width*slots[i][0],y:height*slots[i][1]}]));
  const cell=Math.min(174,width*(width<700?.38:.235));
  if(size<60 || [...points.values()].some((p,i,all)=>p.y<size/2 || p.y+size/2+labelHeight+6>height ||
    all.slice(i+1).some(q=>Math.abs(p.x-q.x)<cell && Math.abs(p.y-q.y)<size+labelHeight+8)))
    return compose(cue,width,height,labelHeight,links);
  return {points,w:width,h:height,size,cell,labelHeight};
}

// Keep an entire level on a common axis. Compact displays can scroll
// internally, preserving the readable minimum instead of shrinking labels.
function arrange(cue:Cue,width:number,height:number,labelHeight:number,links:Cue["routes"]) {
  const ids=cue.rows.flat(), n=ids.length;
  const edges=(links??[]).filter(r=>ids.includes(r.from) && ids.includes(r.to));
  const points=new Map<string,Point>();
  const step=width<580?132:174, row=94+labelHeight;
  if(cue.structure==="cycle" && n>=3){
    const ring=(cycleOrder(ids,edges)??ids).map((id,i)=>{
      const a=i*2*Math.PI/n-Math.PI/2;
      return {id,x:Math.cos(a),y:Math.sin(a)};
    });
    const top=Math.min(...ring.map(p=>p.y)), bottom=Math.max(...ring.map(p=>p.y));
    // Widen the diagram for actors in the same row. Only vertically separate
    // those pairs that cannot already fit side-by-side, including their labels.
    const pairs=ring.flatMap((p,i)=>ring.slice(0,i).map(q=>({
      dx:Math.abs(p.x-q.x),dy:Math.abs(p.y-q.y)
    })));
    const rx=Math.max((width-step)/2,step*.65,...pairs.filter(p=>p.dy<1e-6).map(p=>step/p.dx));
    const ry=Math.max((height-row)/(bottom-top),row/2,...pairs
      .filter(p=>p.dy>=1e-6 && rx*p.dx<step-1e-6).map(p=>row/p.dy));
    const w=2*rx+step,h=ry*(bottom-top)+row;
    const size=Math.min(row-labelHeight-10,step*.57);
    for(const p of ring)points.set(p.id,{x:w/2+rx*p.x,y:(row-labelHeight)/2+ry*(p.y-top)});
    return {points,w,h,size,cell:step,labelHeight};
  }
  // Disconnected mechanisms keep separate lanes, including when some
  // transfers stop. The lane height is proportional to its widest branch.
  // Match cast order even when a divergent path changes the topology.
  if(cue.structure==="comparison" && cue.routes?.length===1 && n>=3 && width<n*step){
    const cols=Math.min(n,Math.max(2,Math.floor(width/128))),rows=Math.ceil(n/cols);
    const w=Math.max(width,128*cols),h=Math.max(height,row*rows);
    ids.forEach((id,i)=>points.set(id,{x:w*(i%cols+.5)/cols,
      y:h*(Math.floor(i/cols)+.5)/rows-labelHeight/2}));
    return {points,w,h,size:Math.min(112,w/cols*.55,h/rows-labelHeight-30),cell:w/cols,labelHeight};
  }
  if(edges.length && (cue.structure==="network" || cue.structure==="comparison") && width>=540){
    const sets=ids.map(id=>[id]);
    for(const {from,to} of edges){
      const a=sets.find(g=>g.includes(from))!,b=sets.find(g=>g.includes(to))!;
      if(a!==b){a.push(...b);sets.splice(sets.indexOf(b),1);}
    }
    if(sets.length>1 && sets.every(g=>g.length>1)){
      const lanes=sets.map(g=>{
        const cast=ids.filter(id=>g.includes(id));
        return frontiers(cast,edges)??cast.map(id=>[id]);
      });
      const weights=lanes.map(l=>Math.max(...l.map(col=>col.length)));
      const count=weights.reduce((a,b)=>a+b,0);
      const columns=Math.max(...lanes.map(l=>l.length));
      const w=Math.max(width,columns*step),h=Math.max(height,count*row);
      let top=0;
      lanes.forEach((lane,i)=>{
        const extent=h*weights[i]/count;
        lane.forEach((col,j)=>col.forEach((id,k)=>points.set(id,{
          x:w*(j+.5)/lane.length,y:top+extent*(k+.5)/col.length-labelHeight/2
        })));
        top+=extent;
      });
      return {points,w,h,size:Math.min(148,w/columns*.58,h/count-labelHeight-30),cell:w/columns,labelHeight};
    }
  }
  const hierarchy=cue.structure==="hierarchy";
  const stack=hierarchy || (width<540 && cue.structure!=="comparison");
  let levels=edges.length?frontiers(ids,edges):undefined;
  if(cue.structure==="comparison" || !levels || levels.length===1)
    levels=ids.map(id=>[id]);
  const breadth=Math.max(...levels.map(l=>l.length));
  const cols=stack?breadth:levels.length, rows=stack?levels.length:breadth;
  const w=Math.max(width,step*cols), h=Math.max(height,row*rows);
  const size=Math.min(160,w/cols*.58,h/rows-labelHeight-30);
  levels.forEach((level,i)=>level.forEach((id,j)=>{
    const depth=(i+.5)/levels.length, across=(j+.5)/level.length;
    points.set(id,{x:w*(stack?across:depth),y:h*(stack?depth:across)-labelHeight/2});
  }));
  return {points,w,h,size,cell:w/cols,labelHeight};
}

// Include the actor name in the swept rectangle. Shared easing keeps both
// endpoints on one interpolation parameter, as for outer scene tracks.
export function requiresCut(previous:ReturnType<typeof compose>,next:ReturnType<typeof compose>) {
  const bounds=(p:Point,layout:typeof next)=>{
    const w=Math.max(layout.size,Math.min(164,layout.cell-8));
    return {x:p.x-w/2,y:p.y-layout.size/2,w,h:layout.size+layout.labelHeight+8};
  };
  const paths=[...next.points].map(([key,p])=>[
    previous.points.has(key)?bounds(previous.points.get(key)!,previous):bounds(p,next),
    bounds(p,next)
  ]);
  return paths.some(([a,b],i)=>paths.slice(0,i).some(([c,d])=>crossing(a,b,c,d)));
}

export function transfers(cue:Cue,layout:ReturnType<typeof compose>) {
  const {size,points,w,h}=layout;
  const labels:{x:number;y:number;width:number}[]=[];
  return (cue.routes??[]).map(({from,to,label,color},index)=>{
    const a=points.get(from)!, b=points.get(to)!;
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
    const ux=dx/len,uy=dy/len;
    const reverse=cue.routes?.some(r=>r.from===to && r.to===from);
    const blocked=[...points.values()].some(p=>p!==a && p!==b &&
      Math.abs((p.x-a.x)*uy-(p.y-a.y)*ux)<size*.7 &&
      (p.x-a.x)*ux+(p.y-a.y)*uy>0 && (p.x-a.x)*ux+(p.y-a.y)*uy<len);
    const curve=blocked ? (a.y+b.y>h ? -1:1)*(ux<0?-1:1)*(size+76) : reverse ? 48 : 0;
    const cx=(a.x+b.x)/2-uy*curve, cy=(a.y+b.y)/2+ux*curve;
    const trim=(p:Point)=>{
      const d=Math.hypot(cx-p.x,cy-p.y);
      const k=Math.min(.89,(size*.55+((cy-p.y)/d>.65?36:6))/d);
      return {x:p.x+(cx-p.x)*k,y:p.y+(cy-p.y)*k};
    };
    const s=trim(a),e=trim(b);
    const at=(t:number)=>({x:(1-t)**2*s.x+2*(1-t)*t*cx+t*t*e.x,y:(1-t)**2*s.y+2*(1-t)*t*cy+t*t*e.y});
    let tag;
    if (label) {
      const width=Math.min(144,26+label.length*7);
      const mid=at(.5);
      const side=reverse?-1:1;
      // Keep the moving marker clear of the full label, even on a diagonal.
      const clearance=Math.ceil(width/2*Math.abs(uy)+15*Math.abs(ux)+16);
      for(const offset of [clearance,-clearance,clearance+26,-clearance-26,clearance+48,-clearance-48]) {
        const x=Math.max(width/2,Math.min(w-width/2,mid.x-uy*offset*side));
        const y=Math.max(20,Math.min(h-20,mid.y+ux*offset*side));
        if(Math.abs((x-mid.x)*uy-(y-mid.y)*ux)<clearance-1)continue;
        if (labels.some(p=>Math.abs(p.x-x)<(p.width+width)/2 && Math.abs(p.y-y)<32) ||
          [...points.values()].some(p=>Math.abs(p.x-x)<(size+width)/2 && y-p.y> -size/2-12 && y-p.y<size/2+40)) continue;
        tag={x,y,width};
        labels.push(tag);
        break;
      }
    }
    return {from,to,label,color,index,at,tag,end:e,angle:Math.atan2(e.y-cy,e.x-cx)*180/Math.PI,
      d:"M"+s.x+" "+s.y+"Q"+cx+" "+cy+" "+e.x+" "+e.y};
  });
}
