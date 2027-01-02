import {round} from "./art.ts";
import {contour,transformContour,type Contour} from "./compression.ts";
import {StoryError} from "./story-critique.ts";
import type {Part,Shot} from "./storyboard.ts";
import {silhouetteInk} from "./visual-critic.ts";

export function railContact(q:string){
  return !/\b(?:rotary|rotating|circular|angular)\b/i.test(q) && /\b(?:shoe|contact|wiper|follower|brush|carriage)\b/i.test(q) &&
    /\b(?:slides?|sliding|glides?|sweeps?|travels?|moves?)\b/i.test(q) &&
    /\b(?:horizontal|straight|linear)\b/i.test(q) && /\b(?:rail|track|strip)\b/i.test(q);
}

export function sliderQuestion(q:string){
  if(/\b(?:rotary|rotating|circular|angular)\b/i.test(q))return false;
  const divider=/\bpotentiometers?\b/i.test(q);
  const resistive=/\bresist(?:ive|ance) (?:tracks?|strips?|rails?)\b/i.test(q);
  const contact=/\b(?:wiper|contact|brush|tap)\b/i.test(q);
  const linear=/\b(?:slide[rs]?|sliding|linear|straight|leftward|rightward|horizontal)\b/i.test(q);
  return linear && (divider || resistive && contact && /\b(?:voltage|output|divider)\b/i.test(q));
}

// A track has one fixed origin. A moving contact and its highlighted span
// interpolate the same coordinates on the same clock, including after seek.
export function bindSweep(parts:Part[],shots:Shot[],shapes:Contour[],paper:string,startFraction?:number){
  const i=shots.findIndex(s=>s.sweep);
  if(i<0)return;
  const shot=shots[i],spec=shot.sweep!;
  const find=(id:string)=>parts.findIndex(p=>p.id===id);
  const rail=find(spec.rail),j=find(shot.focus);
  const group=[shot.focus,...shot.together??[]].map(find);
  const track=shapes[rail],tap=shapes[j];
  if(!i || !track || !tap || !track.closed || !tap.closed || track.w<50 || track.h<3 ||
    parts[j].finish==="linework" || parts[j].leaves || parts[rail].leaves ||
    group.includes(rail) || group.some(k=>k<0) || parts[rail].finish==="linework" ||
    !["section","close"].includes(shot.view) || shot.motion!=="slide" || shot.axis==="y" ||
    shots.some(s=>s.view==="profile" || s.view==="exploded" || s.meet || s.stopBefore || s.reshape ||
      s.bend!=null || s.opening!=null || s!==shot && (s.sweep || s.motion && s.motion!=="hold")))
    throw new StoryError("Use one horizontal sweep shot on a solid stationary rail, with the other shots held.");
  const vertices=track.commands.filter(c=>c.verb!=="Z");
  if(vertices.length!==4 || vertices.some(({verb,values:[x,y]},k)=>{
    const [u,v]=vertices[(k+1)%4].values;
    return verb!==(k?"L":"M") || (x!==u && y!==v);
  }))throw new StoryError("Use a simple horizontal rectangular rail. Name its id in sweep.");
  // A captured fraction belongs to the rail, independent of camera zoom.
  const origin=startFraction==null?tap.x:round(track.l+startFraction*track.w);
  const to=round(track.l+spec.to*track.w),distance=to-origin;
  if(startFraction==null && Math.abs(distance)<8 || Math.min(origin,to)-tap.w/2<track.l || Math.max(origin,to)+tap.w/2>track.r || Math.abs(tap.b-track.t)>10)
    throw new StoryError("Put the small contact just above the rail, near its left end. Choose a destination inside its right half.");
  if((distance>0?/\b(?:moves?|slides?|travels?) (?:to the )?left\b/i:/\b(?:moves?|slides?|travels?) (?:to the )?right\b/i).test(shot.caption))
    throw new StoryError("Match the caption to the direction of travel along the rail.");
  const target=new Map<number,Contour>();
  for(const k of group){
    const start=transformContour(transformContour(shapes[k],"y",track.t-tap.b),"x",origin-tap.x);
    const end=transformContour(start,"x",distance);
    if([start,end].some(c=>c.l<0 || c.r>480 || c.t<26 || c.b>238))
      throw new StoryError("Keep the complete slider and attached handle in view at both ends.");
    shapes[k]=start;
    target.set(k,end);
  }
  const span=(right:number)=>contour([
    {verb:"M",values:[track.l,track.t]},{verb:"L",values:[right,track.t]},
    {verb:"L",values:[right,track.b]},{verb:"L",values:[track.l,track.b]},{verb:"Z",values:[]}
  ]);
  if(find("sweptLength")>=0)throw new StoryError("Reserve sweptLength for the host. Omit duplicate highlights.");
  const base=silhouetteInk(parts[rail].color,paper);
  parts.push({id:"sweptLength",label:"Track from left to contact",role:parts[rail].role,
    color:silhouetteInk(spec.color,base),path:parts[rail].path});
  target.set(shapes.length,span(to));
  shapes.push(span(origin));
  return {i,rail,target,distance};
}
