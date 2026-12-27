import type {Studio} from "@ls/catalog";
import {z} from "zod";
import {move,pen,round} from "./art.ts";
import {parsePath} from "./local-path.ts";

// The director paints continuous, world-sized shapes independently of the
// foreground actors. No SVG document, URL, script or CSS is admitted.
export const scenery=z.strictObject({
  path:z.string().max(220).regex(/^[MLHVQCZA\d.,\s+-]+$/i),
  color:z.string().regex(/^#(?:[\da-f]{3}|[\da-f]{6})$/i),
  stroke:z.number().min(0).max(8).nullish(),
  motion:z.enum(["drift","pulse","rise","still"]).nullish(),
  beat:z.number().int().min(1).max(6).nullish()
});
export const lens=z.enum(["wide","follow","push","reveal"]);
type Point={x:number;y:number};
type Pose=[number,number,number];
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(n,b));
const ease=(t:number)=>t*t*(3-2*t);

export function paintWorld(scene:Studio,i:number,layers:z.infer<typeof scenery>[],mix:(c:string)=>string){
  const draw=pen(scene.frames[i]);
  for(const [k,l] of layers.entries()){
    if(l.beat && l.beat>scene.steps.length)throw Error("Invalid scenery beat");
    const id="scenery-"+k;
    const commands=parsePath(l.path,false,true);
    // Ambient contours often overshoot the canvas. Fit their entire control
    // hull, without independently clipping curve handles or actor geometry.
    const values=commands.flatMap(c=>c.values);
    const bounds=[0,1].map(axis=>{
      const coords=values.filter((_,j)=>j%2===axis);
      const min=Math.min(0,...coords),max=Math.max(100,...coords);
      if(min< -25 || max>125)throw Error("Use 0..100 local coordinates");
      return {min,span:max-min};
    });
    const path=commands.map(({verb,values})=>verb+values.map((v,j)=>{
      const {min,span}=bounds[j%2];
      return Math.round((v-min)*(j%2?207:480)/span);
    }).join(" ")).join("");
    const open=commands.at(-1)?.verb!=="Z" || commands.some((c,n)=>n && c.verb==="M" && commands[n-1].verb!=="Z");
    const width=l.stroke || (open?1.8:0);
    draw.path(id,path,mix(l.color),width?Math.max(.25,width):0);
    if(l.motion && l.motion!=="still" && (!l.beat || i===l.beat-1)){
      move(scene,i,{id},t=>{
        const phase=Math.sin(Math.PI*t)**2;
        if(l.motion==="rise")return [0,-10*phase];
        if(l.motion==="pulse")return [0,0,0,1-.07*phase,1-.72*phase];
        return [12*Math.sin(2*Math.PI*t),0];
      });
    }
  }
}

// One sampled camera, stored in ordinary Studio group tracks. Keep every
// foreground silhouette and label in view. Evidence and captions stay fixed.
// The same neutral pose at a cut makes pausing and seeking deterministic.
export function directCamera(scene:Studio,i:number,mode:z.infer<typeof lens>,from:Point,to:Point,bench:boolean){
  if(mode==="wide")return;
  const frame=scene.frames[i];
  const actors=frame.filter(m=>m[0]==="circle" && m[1].endsWith("-base"));
  const names=frame.filter(m=>m[0]==="text" && m[1].endsWith("_name"));
  let left=480,right=0,top=240,bottom=0;
  function include(x:number,y:number,w:number,h:number){
    left=Math.min(left,x-w);right=Math.max(right,x+w);
    top=Math.min(top,y-h);bottom=Math.max(bottom,y+h);
  }
  for(const a of actors)if(a[0]==="circle")include(a[2],a[3],a[4]+2,a[4]+2);
  for(const a of names)if(a[0]==="text")
    include(a[2],a[3],Array.from(a[4]).reduce((w,c)=>w+(c.charCodeAt(0)>127?1:.58),0)*a[6]/2+1,a[6]*.6);
  const ceiling=bench?113:1,floor=207,cy=(ceiling+floor)/2;
  const max=Math.min(1.35,476/(right-left),(floor-ceiling)/(bottom-top));
  if(max<1 || left<0 || right>480 || top<ceiling || bottom>floor)return;
  const members=frame.map(m=>m[1]).filter(id=>/^(art-unit|lane-|carrier-|scenery-)/.test(id));
  const carrier=scene.tracks?.find(t=>t.frame===i && "members" in t && t.members.includes("courier-"+i));
  if(!carrier || !("members" in carrier))return;
  const poses:Pose[]=[];
  move(scene,i,{members,pivot:[240,cy]},t=>{
    const u=ease(t),focus=mode==="follow"?u:mode==="push"?1:0;
    const strength=Math.sin(Math.PI*t)**2;
    const k=mode==="reveal"?.86:mode==="push"?max:.87+(Math.min(1.18,max)-.87)*u;
    const zoom=Math.min(Math.floor(max*100)/100,round(1+(k-1)*strength));
    const aim=(a:number,b:number,center:number)=>strength*(center-(a+(b-a)*focus))*.26;
    const x=clamp(aim(from.x,to.x,240),-239-(left-240)*zoom,239-(right-240)*zoom);
    const y=clamp(aim(from.y,to.y,cy),ceiling-cy-(top-cy)*zoom,floor-cy-(bottom-cy)*zoom);
    poses.push([round(x),round(y),zoom]);
    return [x,y,0,zoom];
  });
  // Compose the local tangent and translation with that same camera. A
  // Studio mark can belong to only one group. Never double-transform it.
  const [px,py]=carrier.pivot;
  carrier.points.forEach((p,j)=>{
    const [x,y,k]=poses[j];
    p[0]=round(x+(px-240)*(k-1)+p[0]*k);
    p[1]=round(y+(py-cy)*(k-1)+p[1]*k);
    p[3]=round(p[3]*k);
  });
}
