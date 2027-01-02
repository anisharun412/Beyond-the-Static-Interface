import {round} from "./art.ts";
import {contour,type Contour} from "./compression.ts";
import {StoryError} from "./story-critique.ts";
import type {Part,Shot} from "./storyboard.ts";

// A qualitative displacement field, not a stress solver. All layers use
// the same neutral span. Each straight segment maps to an exact quadratic
// including the closing edge, so shared boundaries agree during the tween.
function warp(shape:Contour,left:number,span:number,support:Shot["support"],amount:number){
  const shift=(x:number)=>{
    const u=(x-left)/span;
    return amount*(support==="ends"?4*u*(1-u):support==="right"?(1-u)**2:u*u);
  };
  let x=0,y=0,sx=0,sy=0;
  const commands:Contour["commands"]=[];
  for(const {verb,values} of shape.commands){
    if(!["M","L","Z"].includes(verb))
      throw new StoryError("Use straight M L H V Z edges for bend layers. The host curves them together.");
    const [u,v]=verb==="Z"?[sx,sy]:values;
    if(verb==="M"){
      sx=u;sy=v;
      commands.push({verb,values:[u,round(v+shift(u))]});
    }else{
      const mid=(x+u)/2;
      const control=(y+v)/2+2*shift(mid)-(shift(x)+shift(u))/2;
      if(x===u)commands.push({verb:"L",values:[u,round(v+shift(u))]});
      else commands.push({verb:"Q",values:[mid,round(control),u,round(v+shift(u))]});
      if(verb==="Z")commands.push({verb,values:[]});
    }
    x=u;y=v;
  }
  const next=contour(commands);
  if(next.t<27 || next.b>237 || next.d.length>720)
    throw new StoryError("Center the flexible layers vertically, simplify the outline or reduce bend.");
  return next;
}

export function flexures(parts:Part[],shots:Shot[],rest:Contour[],scale:number){
  const groups=new Map<number,{key:string;support:Shot["support"]}>();
  const targets=new Map<number,Map<number,Contour>>();
  const initial=new Map<number,Contour>();
  const changed=new Map<string,number>();
  for(const [i,s] of shots.entries()){
    if(s.bend==null)continue;
    if(!i || s.view==="profile" || s.view==="exploded" || s.reshape || s.meet || s.stopBefore ||
      s.opening!=null || (s.motion && s.motion!=="hold"))
      throw new StoryError("Use bend alone on a section or close view after the establishing shot.");
    const ids=[s.focus,...s.together??[]].sort();
    const indices=ids.map(id=>parts.findIndex(p=>p.id===id));
    const key=ids.join(" "),support=s.support??groups.get(indices[0])?.support??"left";
    if(indices.some(k=>k<0 || parts[k].leaves || /\b(?:fixed|stationary|immobile)\b/i.test(parts[k].label)))
      throw new StoryError("Bend only existing flexible layers. Leave the fixed support out of together.");
    const left=Math.min(...indices.map(k=>rest[k].l)),span=Math.max(...indices.map(k=>rest[k].r))-left;
    if(span<16)throw new StoryError("Draw flexible layers spanning horizontally between supports.");
    const next=new Map<number,Contour>();
    for(const k of indices){
      const prior=groups.get(k);
      if(prior && (prior.key!==key || prior.support!==support) ||
        shots.some(other=>other.focus===parts[k].id && other.reshape))
        throw new StoryError("Keep the same bend layers and support. Do not mix reshape and bend on these parts.");
      groups.set(k,{key,support});
      initial.set(k,warp(rest[k],left,span,support,0));
      next.set(k,warp(rest[k],left,span,support,s.bend*scale));
    }
    if((changed.get(key)??0)===s.bend)
      throw new StoryError("Change the signed bend from the previous pose. Zero returns to rest.");
    changed.set(key,s.bend);
    targets.set(i,next);
  }
  return {initial,targets};
}
