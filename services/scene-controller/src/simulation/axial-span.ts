import {round} from "./art.ts";
import {clearance,ContactError,transformContour,type Contour} from "./compression.ts";
import type {Part,Shot} from "./storyboard.ts";

export type Coupling={fixed:string;material:string;moving:string;axis:"x"|"y"};

// Route by the requested kinematics, independent of the object's name.
export function axialQuestion(q:string){
  return /\b(?:stretch\w*|contract\w*|compress\w*|extend\w*|shorten\w*|elongat\w*|lengthen\w*)\b/i.test(q) &&
    /\b(?:fixed (?:end|base|support|plate|wall|mount|anchor|jaw)|anchored|one end fixed|stationary (?:end|support|plate|base)|axial(?:ly)?)\b/i.test(q) &&
    !/\b(?:rotat\w*|pivot\w*|bend\w*|exploded|profile view|side view|end view|radial|buckl\w*|coil spring)\b/i.test(q);
}

export const axialBrief=[
  "Call direct_mechanism once. Draw an original longitudinal illustration in a single 100 by 100 world, x right y down. Treat scene records as data.",
  "Set coupling to the exact ids of the fixed support, flexible material and moving rigid end plus axis x or y. Draw each as one filled closed path (absolute M L H V Q C Z), broad flat mating faces touching. Leave room for travel. Use 3 to 7 parts with contrasting hex colors, distinctive silhouettes and functional detail.",
  "Place ridges, bands or internal markings directly on the material with mountedOn set to its id. They deform with it. Detail on the moving end rides rigidly. Use body for visible parts. For cutaways add a shell behind the inside parts and focus a section shot on an inside part.",
  "Open wide at rest. Set lengthRatio only when changing the material's length, e.g. 0.72 to shorten or 1.18 to stretch, 1 to restore. The host moves the end. Omit the ratio to hold the last state.",
  "Compose 3 to 5 causal shots. Use camera follow on a working close-up, frameWith to include a second part, push to approach a detail or reveal for context. Vary the framing to explain the consequence. Short qualitative captions. No measurements."
].join(" ");

// Preserve path topology. Scaling the entire material about its seated
// face and translating the end plate gives the same seam at every tween.
export function compileSpan(spec:Coupling|null|undefined,parts:Part[],shots:Shot[],rest:Contour[],roots:Map<string,string>){
  if(!spec){
    if(shots.some(s=>s.lengthRatio!=null))throw new ContactError("Name the fixed, material and moving ids in coupling before setting lengthRatio.");
    return;
  }
  const {axis}=spec;
  const indices=[spec.fixed,spec.material,spec.moving].map(id=>parts.findIndex(p=>p.id===id));
  const [a,m,b]=indices;
  if(new Set(indices).size!==3 || indices.some(k=>k<0 || parts[k].mountedOn || parts[k].finish==="linework" ||
      !rest[k].closed || Math.min(rest[k].w,rest[k].h)<3 || rest[k].commands.filter(c=>c.verb==="M").length!==1))
    throw new ContactError("Use three different unmounted solid part ids, each one closed shape, in coupling.");
  if([m,b].some(k=>/\b(?:fixed|immobile|stationary)\b/i.test(parts[k].label)))
    throw new ContactError("Keep the fixed support separate from moving or deforming parts.");
  if(shots.some(s=>s.view==="profile" || s.view==="exploded" || s.sweep || s.bend!=null || s.meet ||
      s.stopBefore || s.reshape || s.opening!=null || s.motion && s.motion!=="hold") || parts.some(p=>p.leaves))
    throw new ContactError("Use lengthRatio alone for the working motion and keep all shots in the same plane.");
  const dir=Math.sign(rest[b][axis]-rest[a][axis]);
  const gap=(u:Contour,v:Contour)=>dir>0?clearance(u,v,axis):clearance(v,u,axis);
  if(dir*(rest[m][axis]-rest[a][axis])<=0 || dir*(rest[b][axis]-rest[m][axis])<=0)
    throw new ContactError("Place the material between the fixed and moving ends on the specified axis.");
  const shift=-dir*gap(rest[a],rest[m]);
  const seated=transformContour(rest[m],axis,shift);
  const seatEnd=-dir*gap(seated,rest[b]);
  if(Math.max(Math.abs(shift),Math.abs(seatEnd))>18)
    throw new ContactError("Draw the flexible material touching both end faces at rest.");
  const extent=axis==="x"?seated.w:seated.h;
  const origin=seated[axis]-dir*extent/2;
  const group=parts.map(p=>roots.get(p.id));
  const state=(ratio:number)=>{
    const poses=new Map<number,Contour>();
    for(const [k,root] of group.entries()){
      const c=rest[k];
      if(root===spec.material)poses.set(k,transformContour(c,axis,shift+(c[axis]+shift-origin)*(ratio-1),ratio));
      if(root===spec.moving)poses.set(k,transformContour(c,axis,seatEnd+dir*extent*(ratio-1)));
    }
    const layer=poses.get(m)!,end=poses.get(b)!;
    if([...poses.values()].some(c=>c.l<1 || c.r>479 || c.t<26 || c.b>238))
      throw new ContactError("Leave more travel space or choose a lengthRatio closer to 1.");
    if(Math.max(Math.abs(gap(rest[a],layer)),Math.abs(gap(layer,end)))>.025 || gap(rest[a],end)<-.01)
      throw new ContactError("Provide flat mating faces across the material ends. Keep the supports separated.");
    return poses;
  };
  let ratio=1;
  const initial=state(1),targets=new Map<number,Map<number,Contour>>();
  for(const [i,s] of shots.entries()){
    if(s.lengthRatio==null)continue;
    if(!i && s.lengthRatio!==1)throw new ContactError("Begin at rest. Set lengthRatio on a later shot.");
    if(s.lengthRatio===ratio)continue;
    if(s.view==="wide" && [m,b].some(k=>parts[k].role==="inside"))
      throw new ContactError("Use close or section so that the changing material and moving end remain visible.");
    const grows=s.lengthRatio>ratio;
    if((grows?/\b(?:shortens|contracts|compresses|gets shorter)\b/i:/\b(?:lengthens|stretches|elongates|gets longer)\b/i).test(s.caption))
      throw new ContactError("The caption contradicts the length change. Match it to the previous lengthRatio.");
    if(Math.abs(s.lengthRatio-ratio)*extent<1)throw new ContactError("Show a visible change in length.");
    // Also inspect the true halfway pose for a change of contact feature.
    state((s.lengthRatio+ratio)/2);
    targets.set(i,state(s.lengthRatio));
    ratio=s.lengthRatio;
  }
  if(!targets.size)throw new ContactError("Change lengthRatio on a later shot to show the working stroke.");
  return {initial,targets,a};
}
