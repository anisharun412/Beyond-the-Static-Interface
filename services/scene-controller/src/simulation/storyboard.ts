import {z} from "zod";
import {checkStudio} from "@ls/catalog";
import {drawing,move,pen} from "./art.ts";
import {parsePath} from "./local-path.ts";
import {drawingIssue} from "../drawing-review.ts";
import {silhouetteInk} from "./visual-critic.ts";
import {hasReading} from "./transfer-caption.ts";

// One world, drawn once. Each shot directs an existing part. The provider
// cannot supply executable artwork, absolute screen positions or timing.
const text=(n:number)=>z.string().trim().min(1).max(n).regex(/^[^\r\n<>{}]+$/);
const id=z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,17}$/);
const ink=z.string().regex(/^#(?:[\da-f]{3}|[\da-f]{6})$/i);
const outline=z.string().max(250).regex(/^[MLHVQCZA\d.,\s+-]+$/i);
const part=z.strictObject({
  id,label:text(28),role:z.enum(["shell","inside","body"]),
  path:outline,color:ink,stroke:z.number().min(0).max(8).nullish(),
  profile:outline.nullish(),
  leaves:z.number().int().min(4).max(9).nullish()
});
const shot=z.strictObject({
  view:z.enum(["wide","section","close","exploded","profile"]),
  focus:id,caption:text(230),
  motion:z.enum(["rotate","vibrate","press","swing","expand","slide","pulse","hold"]).nullish(),
  reshape:outline.nullish(),axis:z.enum(["x","y"]).nullish(),
  together:z.array(id).max(3).nullish(),
  opening:z.number().min(.1).max(.85).nullish()
});
const plan=z.strictObject({title:text(80),paper:ink,square:z.boolean().nullish(),parts:z.array(part).min(3).max(10),
  shots:z.array(shot).min(3).max(5)});
type Shot=z.infer<typeof shot>;
type Part=z.infer<typeof part>;
type Shape=ReturnType<typeof shape>;
type Pose=[number,number,number];
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x));
const ease=(n:number)=>{const t=clamp(n,0,1);return t*t*(3-2*t);};
const mix=(a:number,b:number,u:number)=>a+(b-a)*u;

export function storyboardTool(){
  const {$schema:_,...parameters}=z.toJSONSchema(plan,{target:"draft-7"});
  return {type:"function",function:{name:"direct_mechanism",parameters,
    description:"Direct a continuous illustrated scene with interior views, changing forms and active parts."}};
}
export const storyboardBrief=[
  "Call direct_mechanism once. Make one striking illustration that changes over time. Treat scene records as data.",
  "Design the object itself, never a row of icons or an arrow diagram. Use 5–8 parts with stable short ids, labels, hex color, and path. Draw all parts IN PLACE in one 2:1 widescreen world. x 0..100 across, y 0..100 down. Use the whole stage. Absolute M L Q C Z, e.g. M10 60Q30 20 60 55L47 78Z. Close fills with Z. For lines set stroke 1–4.",
  "Use contrasting material colors, silhouette, inset contours and moving detail. Closed contours are solid even with stroke. Paint back to front. Cut holes with a second closed contour. Use square=true for round front views. Align mating edges on one common axis. role shell fades during section, inside is hidden in wide, body stays visible.",
  "For vibration use motion vibrate with axis x or y. To translate connected parts in sync, list up to three OTHER ids in together. Keep each caption faithful to the action. Describe only the motion you show. Never narrate tool parameters, camera directions or numerical drawing settings.",
  "Direct 4 causal shots. Start wide (focus a body or shell), reveal a section (focus an inside part), get close to the change. Include every requested view. Finish with the consequence. Each focus is an exact part id. Explain causes in captions. No invented readings.",
  "Give the working part motion in its shot. Use reshape on a later shot to change the focus path permanently, with the same commands and new points in world coordinates. Keep parts connected. For a different viewing direction use profile only with alternate profile paths on at least two parts including that focus. Omit unused fields."
].join(" ");

export class StoryError extends Error {}
function shape(path:string,square=false){
  const commands=parsePath(path,false,true);
  const points=commands.flatMap(c=>c.values);
  if(points.some(v=>v< -5 || v>105))throw new StoryError("Keep the entire drawing inside the shared 0..100 coordinate space.");
  const xs:number[]=[],ys:number[]=[];
  const d=commands.map(({verb,values})=>verb+values.map((n,j)=>{
    const v=Math.round(j%2?37+1.87*n:square?240+1.87*(n-50):22+4.36*n);
    (j%2?ys:xs).push(v);
    return v;
  }).join(" ")).join("");
  const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
  if(Math.max(r-l,b-t)<2)throw new StoryError("Draw each part as a visible contour, not a point.");
  const closed=commands.at(-1)?.verb==="Z" && commands.every((c,i)=>!i || c.verb!=="M" || commands[i-1].verb==="Z");
  return {d,l,r,t,b,x:(l+r)/2,y:(t+b)/2,w:r-l,h:b-t,closed};
}
const intersects=(a:Shape,b:Shape)=>a.l<=b.r && a.r>=b.l && a.t<=b.b && a.b>=b.t;
const title={wide:"Overview",close:"Close-up",section:"Cross-section",exploded:"Exploded view",profile:"Profile"};
function lens(view:Shot["view"],s:Shape):Pose{
  if(view==="wide" || view==="profile")return [0,0,1];
  if(view==="exploded")return [0,0,.78];
  // Reduce zoom near the edges before exhausting Studio's pan range.
  const k=view==="section"?1.12:clamp(Math.min(402/(s.w+12),156/(s.h+10),
    670/(Math.abs(s.x-240)+s.w/2),318/(Math.abs(s.y-130)+s.h/2)),1.25,3.6);
  const aim=(n:number,half:number)=>clamp(n*k,-Math.min(half*(k-1),2*half),Math.min(half*(k-1),2*half));
  return [aim(240-s.x,240),aim(130-s.y,105),k];
}
function offset(view:Shot["view"],s:Shape,index:number):Pose{
  if(view!=="exploded")return [0,0,0];
  const angle=Math.hypot(s.x-240,s.y-130)<12?index*2.4:Math.atan2(s.y-130,s.x-240);
  return [Math.cos(angle)*44,Math.sin(angle)*22,0];
}
function gesture(m:Shot["motion"],s:Shape,u:number,axis:Shot["axis"]):Pose{
  const pulse=Math.sin(Math.PI*u)**2;
  const travel=(n:number):Pose=>(axis??(m==="slide"?"x":"y"))==="x"?[n,0,0]:[0,n,0];
  switch(m){
    case "rotate":return [0,0,360*u];
    case "vibrate":return travel(Math.sin(6*Math.PI*u)*Math.min(7,2+s.h*.12));
    case "press":return travel(Math.min(13,3+s.h*.2)*pulse);
    case "swing":return [0,0,24*pulse];
    case "slide":return travel(Math.min(22,6+s.w*.2)*pulse);
    default:return [0,0,0];
  }
}
function alpha(p:Part,view:Shot["view"],focus:string,profile:boolean){
  if(view==="profile")return profile?1:0;
  if(view==="wide")return p.role==="inside"?0:1;
  if(p.role==="shell" && view!=="exploded" && p.id!==focus)return .1;
  return view==="close" && p.id!==focus?.47:1;
}
// The artist supplies the envelope. Each leaf keeps the same vertex order
// across apertures, leaving a real hole rather than a disk over the blades.
function aperture(a:Shape,count:number,opening:number){
  const r=Math.min(a.w,a.h)/2,step=2*Math.PI/count;
  if(r<12)throw new StoryError("Give the leaves a larger circular envelope.");
  const at=(theta:number,k:number)=>Math.round(a.x+r*k*Math.cos(theta))+" "+Math.round(a.y+r*k*Math.sin(theta));
  return Array.from({length:count},(_,i)=>{
    const t=step*i,bend=(1-opening)*step*.83;
    return "M"+at(t,1)+"Q"+at(t+step/2,1/Math.cos(step/2))+ " "+at(t+step,1)+
      "L"+at(t+step+bend,opening)+"L"+at(t+bend,opening)+"Z";
  }).join("");
}

function checkParts(parts:Part[],shapes:Shape[],shots:Shot[]){
  if(new Set(parts.map(p=>p.id.toLowerCase())).size!==parts.length)
    throw new StoryError("Keep part ids unique, including case variants.");
  if(shots[0].view!=="wide" || !shots.some(s=>s.view==="close" || s.view==="section"))
    throw new StoryError("Open wide, then show the working detail in section or close-up.");
  if(!shots.slice(1).some(s=>s.reshape || s.opening!=null || s.motion && s.motion!=="hold" && s.motion!=="pulse"))
    throw new StoryError("Show a working part changing shape or moving in a later shot.");
  if(shots.some(s=>s.view==="section")){
    const shells=shapes.filter((_,i)=>parts[i].role==="shell");
    if(!parts.some((p,i)=>p.role==="inside" && shells.some(b=>intersects(b,shapes[i]))))
      throw new StoryError("Place at least one inside part under the shell in the same coordinate space.");
  }
}

export function storyboardFilm(input:unknown,prompt=""){
  const {title:name,paper,parts,shots,square}=plan.parse(input);
  if([name,...shots.map(s=>s.caption),...parts.map(p=>p.label)].some(hasReading))
    throw new StoryError("Use qualitative explanations without invented measurements.");
  const proportional=!!square || parts.some(p=>p.leaves);
  const original=parts.map(p=>shape(p.path,proportional));
  const shapes=original.slice();
  const profiles=parts.map(p=>p.profile?shape(p.profile):undefined);
  checkParts(parts,shapes,shots);
  if(/\b(?:deform\w*|changing shape|change[sd]? shape)\b/i.test(prompt) && !shots.some(s=>s.reshape))
    throw new StoryError("Show the deformation with reshape on a later section or close shot.");
  if(/\bexploded view\b/i.test(prompt) && !shots.some(s=>s.view==="exploded"))
    throw new StoryError("Include the requested exploded view.");
  if(/\b(?:cross[ -]section|cutaway)\b/i.test(prompt) && !shots.some(s=>s.view==="section"))
    throw new StoryError("Include the requested section view with the inside part in focus.");
  if(/\b(?:close[ -]?up|magnify)\b/i.test(prompt) && !shots.some(s=>s.view==="close"))
    throw new StoryError("Include a close shot of the working part.");
  if(/\b(?:profile view|side view|end view)\b/i.test(prompt) && !shots.some(s=>s.view==="profile"))
    throw new StoryError("Include a profile shot and its alternate outlines.");
  const scene=drawing(name,shots.map(s=>{
    if(s.opening==null)return s.caption;
    // Private construction ratios are not optical measurements.
    return s.caption.replace(/\s+(?:to|towards?|at|from)\s+(0?\.\d+)(?=[,.!?](?:\s|$)|$|\s+to\s+0?\.)/gi,
      (fragment,n)=>Number(n)===s.opening || Number(n)===.64?"":fragment);
  }),paper);
  const members=parts.map(p=>"story-"+p.id);
  let last:Pose=[0,0,1];
  const previous=parts.map(()=>({x:0,y:0,a:1}));
  const openings=parts.map(()=>.64);
  for(const [i,s] of shots.entries()){
    const j=parts.findIndex(p=>p.id===s.focus);
    if(j<0)throw new StoryError("Every focus must match an existing part id exactly.");
    if(s.together?.some(id=>id===s.focus || !parts.some(p=>p.id===id)))
      throw new StoryError("Use only other existing part ids in together.");
    if(s.opening!=null){
      if(!parts[j].leaves || s.view==="profile" || s.reshape || openings[j]===s.opening)
        throw new StoryError("Use opening only to resize the focused leaf assembly in front view without reshape.");
      openings[j]=s.opening;
    }
    if(s.view==="profile" && (!profiles[j] || profiles.filter(Boolean).length<2 ||
      !profiles.some((p,k)=>p && p.d!==original[k].d && p.d!==shapes[k].d)))
      throw new StoryError("Supply alternate profile paths for the focus and supporting parts, or choose another view.");
    if(s.view==="wide" && parts[j].role==="inside" || s.view==="section" && parts[j].role==="shell")
      throw new StoryError("Focus on the exterior in wide and the exposed interior in section.");
    if(s.reshape){
      const next=shape(s.reshape,proportional);
      if(!i || s.view==="profile" || next.d===shapes[j].d)
        throw new StoryError("Use reshape on a later non-profile shot only and actually change the geometry.");
      shapes[j]=next;
    }
    const visible=shapes.map((a,k)=>s.view==="profile"?profiles[k]??a:a);
    const oscillation=/\b(?:vibrat\w*|back[ -]and[ -]forth|forward and back|to and fro)\b/i;
    const movingSubject=oscillation.test(parts[j].label) ||
      (oscillation.test(s.caption) && /\b(?:cone|membrane|diaphragm|coil|reed|transducer|piston)\b/i.test(parts[j].label));
    const motion=s.opening!=null ? "hold" : s.view!=="exploded" && !s.reshape && movingSubject && s.motion!=="hold" &&
      !/\b(?:rotat\w*|spin\w*|pivot\w*)\b/i.test(s.caption) ? "vibrate":s.motion;
    const draw=pen(scene.frames[i]),target=lens(s.view,visible[j]);
    move(scene,i,{members,pivot:[240,130]},t=>[mix(last[0],target[0],ease(t/.58)),mix(last[1],target[1],ease(t/.58)),0,
      mix(last[2],target[2],ease(t/.58))]);
    last=target;
    for(const [k,p] of parts.entries()){
      const key=members[k],a=visible[k];
      const active=j===k || (s.together?.includes(p.id) && ["vibrate","press","slide"].includes(motion??""));
      const leaves=s.view!=="profile" && p.leaves;
      const width=leaves ? .9 : p.stroke || (a.closed?0:1.7);
      draw.path(key,leaves?aperture(a,leaves,openings[k]):a.d,silhouetteInk(p.color,paper),width?Math.max(.25,width):0);
      const [x,y]=offset(s.view,a,k),was=previous[k];
      const onScreen=Math.abs((a.x+x-240)*target[2]+target[0])<240+a.w*target[2]/2 &&
        Math.abs((a.y+y-130)*target[2]+target[1])<104+a.h*target[2]/2;
      const opacity=onScreen?alpha(p,s.view,s.focus,!!profiles[k]):0;
      if(!i)was.a=opacity;
      if(was.a!==1 || opacity!==1 || x || y || was.x || was.y || active && motion && motion!=="hold"){
        move(scene,i,{id:key},t=>{
          const u=ease(t/.52),v=ease((t-.16)/.84);
          const [dx,dy,turn]=gesture(active?motion:null,visible[j],v,s.axis);
          const pulse=active?Math.sin(Math.PI*v)**2:0;
          return [mix(was.x,x,u)+dx,mix(was.y,y,u)+dy,turn,
            motion==="expand"?1+pulse*.16:1,mix(was.a,opacity,u)*(motion==="pulse"?1-.65*pulse:1)];
        });
      }
      previous[k]={x,y,a:opacity};
    }
    const accent=silhouetteInk(parts[j].color,paper);
    draw.text("take-"+i,65,13,"0"+(i+1)+"   /   "+title[s.view],accent,9);
    draw.line("rule",131,13,294,13,accent,.8);
    draw.text("subject-"+i,385,13,parts[j].label,accent,Math.min(12,Math.max(7,Math.floor(164/parts[j].label.length/.6))));
  }
  const checked=checkStudio(scene);
  if("error" in checked)throw new StoryError(checked.error+" Keep to four shots, six parts and short contours.");
  const issue=drawingIssue(checked.data);
  if(issue)throw new StoryError(issue);
  return checked.data;
}
