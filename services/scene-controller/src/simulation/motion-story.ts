import type {Mark,Studio} from "@ls/catalog";
import {move,pen,round} from "./art.ts";
import {face} from "./relationships.ts";
import {legibleInk} from "./visual-critic.ts";

type Actor={id:string;label?:string;boxes:number[][];turn?:unknown;follow?:string;pinTo?:unknown;
  parts:{morph?:unknown}[]};
type Bounds={left:number;right:number;top:number;bottom:number};
const centre=([x,y,w,h]:number[])=>[x+w/2,y+h/2];
const rigid=(a:Actor)=>!a.turn && !a.parts.some(p=>p.morph) &&
  a.boxes.every(b=>b[2]===a.boxes[0][2] && b[3]===a.boxes[0][3]);

// Only correct an unambiguous assertion about a named rigid body. A
// counterfactual, a relative motion or a rotation needs more context.
export function groundTravel(actors:Actor[],steps:string[]){
  const names=actors.map(a=>a.label?.trim().toLowerCase());
  for(const [index,a] of actors.entries()){
    const name=names[index];
    if(!name || names.indexOf(name)!==names.lastIndexOf(name) || !rigid(a))continue;
    const positions=a.boxes.map(centre);
    for(let i=1;i<steps.length;i++){
      const line=steps[i].trim().toLowerCase().replace(/^the /,"");
      if(!line.startsWith(name+" ") || /[?]|\b(?:if|relative|appears|would|until|then)\b/.test(line))continue;
      const verb=line.slice(name.length+1);
      // Preserve other clauses for the joint review and bounded repair.
      if(!/^(?:(?:moves?|slides?|travels?|shifts?) (?:to the )?(?:left|right|up|down)(?:wards?)?|(?:remains|stays|is) (?:stationary|fixed|still|motionless))\.?$/.test(verb))continue;
      const direction=/^(?:moves?|slides?|travels?|shifts?) (?:to the )?(left|right|up|down)(?:wards?)?\b/.exec(verb)?.[1];
      const still=/^(?:remains|stays|is) (?:stationary|fixed|still|motionless)\b/.test(verb);
      if(!direction && !still)continue;
      const dx=positions[i][0]-positions[i-1][0],dy=positions[i][1]-positions[i-1][1];
      if(Math.abs(dx)>.1 && Math.abs(dy)>.1)continue;
      const actual=Math.abs(dx)>.1?(dx>0?"right":"left"):Math.abs(dy)>.1?(dy>0?"down":"up"):undefined;
      if(direction!==actual)steps[i]=a.label+(actual?" moves "+actual+".":" stays in position.");
    }
  }
}

// Fit a direction guide alongside the subject, never across its artwork.
// Reserve the entire swept interval, including tracks in previous cues.
// Matching path commands let the same clock extend and retract the arrow.
export function travelGuides(view:Studio,actors:Actor[],extent:(m:Mark)=>Bounds){
  const occupied=new Map<string,Bounds>();
  for(const frame of view.frames)for(const m of frame){
    const b=extent(m),a=occupied.get(m[1]);
    occupied.set(m[1],a?{left:Math.min(a.left,b.left),right:Math.max(a.right,b.right),
      top:Math.min(a.top,b.top),bottom:Math.max(a.bottom,b.bottom)}:b);
  }
  const ink=legibleInk("#007a91",view.background);
  let count=0;
  for(const a of actors){
    if(a.follow || a.pinTo || !rigid(a))continue;
    const centres=a.boxes.map(centre);
    const ranges=[0,1].map(k=>Math.max(...centres.map(c=>c[k]))-Math.min(...centres.map(c=>c[k])));
    const axis=ranges[0]>ranges[1]?0:1;
    if(ranges[axis]<12 || ranges[1-axis]>.01)continue;
    const values=centres.map(c=>c[axis]),min=Math.min(...values),max=Math.max(...values);
    const candidates:number[]=[];
    const start=a.boxes[0][1-axis],end=start+a.boxes[0][3-axis];
    for(let d=10;d<=54;d+=4)candidates.push(start-d,end+d);
    for(const lane of candidates){
      const band=axis?{left:lane-7,right:lane+7,top:min-3,bottom:max+3}:
        {top:lane-7,bottom:lane+7,left:min-3,right:max+3};
      if(band.left<1 || band.right>479 || band.top<1 || band.bottom>239 ||
        [...occupied.values()].some(b=>band.left<b.right && band.right>b.left &&
          band.top<b.bottom && band.bottom>b.top))continue;
      const id="art-travel-"+count;
      occupied.set(id,band);
      const point=(x:number,y:number)=>(axis?[lane+y,x]:[x,lane+y]).map(round).join(" ");
      values.forEach((x,i)=>{
        const last=i?values[i-1]:x;
        const wing=x-Math.sign(x-last)*Math.min(6,Math.abs(x-last));
        const d="M"+point(last,0)+" L"+point(x,0)+" M"+point(wing,-4)+" L"+point(x,0)+" L"+point(wing,4);
        pen(view.frames[i]).path(id,d,ink,2);
      });
      count++;
      break;
    }
    if(count===2)break;
  }
  return count;
}

type Solid=Parameters<typeof face>[0];
export function fallingStream(view:Studio,source:Solid,gate:Solid,
  reserved:[number,number,number,number][]){
  const port=face(source,"bottom"),[l,t,w,h]=source.boxes[0];
  const x=l+w*port[0]/100,y=t+h*port[1]/100;
  const length=Math.min(68,232-y);
  if(length<14 || gate.boxes.slice(1,3).some(([u,,width])=>u<x+4 && u+width>x-4))
    throw Error("Invalid outlet contact");
  // Include both offset particles, their radii and the end of the fall.
  reserved.push([x-6,y-2,12,length+8]);
  const ink=legibleInk("#db8535",view.background);
  for(const [i,frame] of view.frames.entries())for(let j=0;j<4;j++){
    const id="art-drop"+j+"-flow";
    pen(frame).dot(id,x+(j%2?1:-1)*1.4,y+2,2,ink);
    move(view,i,{id},time=>{
      const f=Math.max(0,time-j/5);
      return [0,length*f*f,0,1,i===2 && f>0?1:0];
    });
  }
}
// The middle cue holds the slider fixed for the schematic transit.
// Hide the route on closure to avoid playing the fluid backwards.
export function openStream(view:Studio,seat:Solid,slider:Solid,support:Solid,
  reserved:[number,number,number,number][]){
  const dock=slider.dock!;
  const axis=dock.side==="left" || dock.side==="right"?0:1,cross=1-axis;
  const sign=dock.side==="left" || dock.side==="top"?-1:1;
  const local=face(seat,dock.side),base=seat.boxes[2],head=slider.boxes[2];
  const origin=local.map((v,k)=>base[k]+v*base[k+2]/100);
  const point=(length:number,height:number)=>{
    const p=[...origin];
    p[axis]+=sign*length;p[cross]+=height;
    return p.map(round);
  };
  const near=(box:number[])=>sign*(box[axis]-origin[axis])-(sign<0?box[axis+2]:0);
  const far=(box:number[])=>near(box)+box[axis+2];
  // The solver has fitted the boxes to the viewport. The original
  // world-unit dock gaps are no longer in the indicator's coordinates.
  const gap=sign*(head[axis]-slider.boxes[0][axis]),bend=gap/2;
  const last=Math.min(far(head)+5,near(support.boxes[2])-6);
  const inlet=near(base)-10;
  if(gap<10 || last<gap+5 || inlet>=-5)return;
  for(const side of [-1,1]){
    const bypass=head[cross]+(side===1?head[cross+2]:0)-origin[cross]+side*10;
    const points=[point(inlet,0),point(bend,0),point(bend,bypass),point(last,bypass)];
    const corners=[...points,point(last-6,bypass-4),point(last-6,bypass+4)];
    if(corners.some(([x,y])=>x<4 || x>476 || y<4 || y>236))continue;
    // Reserve just the three stroke corridors. A single bounding box
    // would also consume the space between the bends and hide labels.
    points.slice(1).forEach(([x,y],i)=>{
      const [u,v]=points[i];
      reserved.push([Math.min(x,u)-6,Math.min(y,v)-6,Math.abs(x-u)+12,Math.abs(y-v)+12]);
    });
    const path="M"+points.map(p=>p.join(" ")).join(" L")+" M"+corners[4].join(" ")+
      " L"+points[3].join(" ")+" L"+corners[5].join(" ");
    for(const [i,frame] of view.frames.entries()){
      const draw=pen(frame);
      draw.path("art-port-flow",path,"#073656",4);
      draw.path("art-water-flow",path,"#46dffa",2);
      draw.dot("art-pulse-flow",points[0][0],points[0][1],3,"#06b4ee");
      for(const id of ["art-port-flow","art-water-flow"])
        move(view,i,{id},()=>[0,0,0,1,i===2?1:0]);
      move(view,i,{id:"art-pulse-flow"},t=>{
        // Sample the corners exactly so interpolation never cuts through
        // the moving face, even at the shortest permissible opening.
        const q=t*3,j=Math.min(2,Math.floor(q)),u=q-j;
        return [0,1].map(k=>points[j][k]*(1-u)+points[j+1][k]*u-points[0][k])
          .concat(0,1,i===2?1:0);
      });
    }
    return;
  }
}
