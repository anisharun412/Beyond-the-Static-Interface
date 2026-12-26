import type {Mark,Studio} from "@ls/catalog";
import {luminance} from "@ls/catalog";
import {round} from "./art.ts";

type Point=number[];
const cross=([x,y]:Point,[u,v]:Point,[a,b]:Point)=>(u-x)*(b-y)-(v-y)*(a-x);
function meets(a:Point,b:Point,c:Point,d:Point){
  return [0,1].every(k=>Math.max(a[k],b[k])>=Math.min(c[k],d[k]) &&
    Math.max(c[k],d[k])>=Math.min(a[k],b[k])) &&
    cross(a,b,c)*cross(a,b,d)<=0 && cross(c,d,a)*cross(c,d,b)<=0;
}

// Normalize a repeated closing vertex. A crossing would make the inside of
// the component ambiguous and could put an instrument outside its face.
export function polygon(points:Point[]){
  const same=(a:Point,b:Point)=>a[0]===b[0] && a[1]===b[1];
  const clean=points.filter((p,i)=>!same(p,points[(i+1)%points.length]));
  if(clean.length<3)throw Error("Collapsed outline");
  for(const [i,a] of clean.entries()){
    const b=clean[(i+1)%clean.length];
    for(let j=i+2;j<clean.length;j++){
      if(i===0 && j===clean.length-1)continue;
      if(meets(a,b,clean[j],clean[(j+1)%clean.length]))throw Error("Crossing outline");
    }
  }
  return clean;
}

// Search bounded rectangles within an authored polygon. A center test
// plus no boundary crossings keeps the entire face inside concave shapes.
export function inset(points:Point[]){
  const rect=tryInset(points);
  if(!rect)throw Error("No legible interior");
  return rect;
}
export function tryInset(points:Point[]){
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const left=Math.min(...xs),top=Math.min(...ys);
  const width=Math.max(...xs)-left,height=Math.max(...ys)-top;
  const edges=points.map((a,i)=>[a,points[(i+1)%points.length]]);
  for(const scale of [.76,.64,.52,.4,.3,.2]){
    const w=round(width*scale),h=round(height*scale);
    if(w<10 || h<12)continue;
    for(const u of [.5,.35,.65,.2,.8])for(const v of [.5,.35,.65,.2,.8]){
      const x=round(left+width*u),y=round(top+height*v);
      const inside=edges.filter(([[a,b],[c,d]])=>(b>y)!==(d>y) && x<a+(c-a)*(y-b)/(d-b)).length%2;
      if(!inside)continue;
      const l=round(x-w/2),t=round(y-h/2);
      const corners=[[l-2,t-2],[l+w+2,t-2],[l+w+2,t+h+2],[l-2,t+h+2]];
      if(!edges.some(([a,b])=>corners.some((p,i)=>meets(a,b,p,corners[(i+1)%4]))))
        return [l,t,w,h];
    }
  }
}

const light=(hex:string)=>luminance(hex.length===4?hex.replace(/[^#]/g,c=>c+c):hex);
// Preserve the authored material hue as far as possible. Move toward
// black or white only when the exposed silhouette merges into the paper.
export function silhouetteInk(ink:string,paper:string){
  const ground=light(paper);
  const contrast=(color:string)=>{
    const value=light(color);
    return (Math.max(value,ground)+.05)/(Math.min(value,ground)+.05);
  };
  if(contrast(ink)>=3)return ink;
  const color=ink.length===4?ink.replace(/[^#]/g,c=>c+c):ink;
  const end=ground>.18?0:255;
  const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
  for(let step=1;step<32;step++){
    const fitted="#"+rgb.map(c=>Math.round(c+(end-c)*step/32).toString(16).padStart(2,"0")).join("");
    if(contrast(fitted)>=3)return fitted;
  }
  return end?"#ffffff":"#000000";
}
export function legibleInk(ink:string,ground:string){
  const a=light(ink),b=light(ground);
  return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=3?ink:b>.22?"#081321":"#edfbff";
}

type Rect=Extract<Mark,["rect",...unknown[]]>;
function overlaps(a:number[],b:number[]){
  const [x,y,w,h]=a,[l,t,u,v]=b;
  const dx=Math.min(x+w,l+u)-Math.max(x,l),dy=Math.min(y+h,t+v)-Math.max(y,t);
  return dx>.5 && dy>.5 && dx*dy>.12*Math.min(w*h,u*v);
}

// Measured fills may share a panel, never the same painted area. Examine
// intermediate positions too, since two disjoint end poses can swap sides.
export function reviewFills(view:Studio,ids:string[]){
  if(!ids.length)return;
  const rects=view.frames.map(frame=>ids.map(id=>{
    const m=frame.find((p):p is Rect=>p[0]==="rect" && p[1]===id);
    if(!m)throw Error("Missing measured fill");
    // A later opaque panel or disc can bury an otherwise valid reading.
    // Ignore tracked children whose screen pose differs from the base.
    if(m[4]>=2 && m[5]>=2){
      const later=frame.slice(frame.indexOf(m)+1).filter(p=>
        !ids.includes(p[1]) && (p[0]==="rect" || p[0]==="circle") &&
        !view.tracks?.some(t=>"id" in t && t.id===p[1]));
      // A thermometer's bulb deliberately shares the bottom of the stem.
      // Measure the exposed stem above the bulb, including its outer rim.
      const bulb=later.find(p=>p[0]==="circle" && p[5]===m[6] &&
        Math.abs(p[2]-m[2]-m[4]/2)<.1 && p[3]>=m[3]+m[5]-.01);
      const cap=bulb?.[0]==="circle"?Math.max(...later.map(p=>
        p[0]==="circle" && p[2]===bulb[2] && p[3]===bulb[3]?p[4]:0)):0;
      const stem=bulb?.[0]==="circle"?Math.min(m[5],bulb[3]-cap-m[3]):m[5];
      let covered=0;
      for(const u of [.2,.5,.8])for(const v of [.2,.5,.8]){
        const x=m[2]+m[4]*u,y=m[3]+(stem>0?stem:m[5])*v;
        if(later.some(p=>p[0]==="circle"?p!==bulb && Math.hypot(x-p[2],y-p[3])<p[4]:
          p[0]==="rect" && x>=p[2] && x<=p[2]+p[4] && y>=p[3] && y<=p[3]+p[5]))covered++;
      }
      if(covered>=5)throw Error("Obscured measured fill");
    }
    return [m[2],m[3],m[4],m[5]];
  }));
  for(const [i,frame] of rects.entries()){
    const prev=rects[i-1]??frame;
    for(let k=i?1:12;k<=12;k++){
      const boxes=frame.map((r,j)=>r.map((v,n)=>prev[j][n]+(v-prev[j][n])*k/12));
      if(boxes.some((r,j)=>boxes.slice(j+1).some(s=>overlaps(r,s))))throw Error("Overlapping measured fills");
    }
  }
}
