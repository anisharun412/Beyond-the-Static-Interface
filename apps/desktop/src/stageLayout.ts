import type { Stage } from "@ls/catalog";
import { crossing } from "@ls/choreography";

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
export function compose(cue:Cue,width:number,height:number,labelHeight=36) {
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
