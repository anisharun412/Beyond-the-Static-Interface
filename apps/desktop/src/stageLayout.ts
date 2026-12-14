import type { Stage } from "@ls/catalog";
import { crossing, frontiers } from "@ls/choreography";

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
      for(const offset of Math.abs(uy)>.7 ? [width/2+10,-width/2-10,64,-64,90,-90] : [17,-19,38,-40,62,-64,85,-86]) {
        const x=Math.max(width/2,Math.min(w-width/2,mid.x-uy*offset*side));
        const y=Math.max(20,Math.min(h-20,mid.y+ux*offset*side));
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
