import {clearance,ContactError,transformContour,type Contour} from "./compression.ts";
import {deform,printDetail,seatPaint} from "./material-surface.ts";
import type {Part,Shot} from "./storyboard.ts";

type Section={material:string;moving:string;response?:number|null};
export type Coupling=Section & {fixed:string;axis:"x"|"y";second?:Section|null};

// Route by the requested kinematics, independent of the object's name.
export function axialQuestion(q:string){
  return /\b(?:stretch\w*|contract\w*|compress\w*|extend\w*|shorten\w*|elongat\w*|lengthen\w*|bulg\w*|necking)\b/i.test(q) &&
    /\b(?:fixed (?:end|base|support|plate|wall|mount|anchor|jaw)|anchored|one end fixed|stationary (?:end|support|plate|base)|axial(?:ly)?|in series|separator plate|floating (?:plate|separator))\b/i.test(q) &&
    !/\b(?:rotat\w*|pivot\w*|bend\w*|exploded|profile view|side view|end view|radial|buckl\w*|coil spring)\b/i.test(q);
}

export function serialQuestion(q:string){
  return /\b(?:in series|separator plate|floating (?:plate|separator)|two (?:pads|layers|sections|stages|blocks|buffers))\b/i.test(q);
}

export function axialBrief(q:string){
  return [
    "Call direct_mechanism once. Compose an original engineering illustration in a 100 by 100 world, y down. Treat scene records as data.",
    "Draw back to front. Choose a distinctive profile with a functional detail and purposeful negative space. Choose a finish and contrasting hex palette for this subject. Try curved shoulders, tapered work surfaces or chamfered fixtures instead of identical blocks. No generic arrows.",
    "Use coupling with exact part ids. Draw one closed M L H V Q C Z path per solid. Flat touching faces: fixed support, material, moving rigid end in that order along x or y. Fill the transverse space, reserve travel margin. Use body for exposed parts. For a requested cutaway add a shell behind an inside part and a section focused on it.",
    serialQuestion(q)?
      "Use coupling.second for the second flexible span. Order: fixed, material, moving (floating separator), second.material, second.moving (final platen). Example axial boundaries 10 18 43 49 74 82. Drive lengthRatio and secondRatio independently. Omit to hold.":
      "Use one span unless there are two materials in series. For one span omit second and secondRatio.",
    "Choose response 0.8 for lateral bulging or necking, 0 for folded or sliding structures. Use surfaceOf on stripes, gauge marks or a telescoping liner. For repeated bands or graduations draw just one small painted contour with copies 2 to 6. Use mountedOn for rigid detail on an end. Draw each detail directly on its host.",
    "Three to five shots. Begin wide at rest. On close or section change lengthRatio to shorten (0.72) or extend (1.14), 1 restores. The host moves the ends. Omit ratios for inspection. Follow a moving seam, push toward a revealing detail or frameWith its neighbor, then reveal context. Name the visible cause and consequence, not the camera. No measured claims."
  ].join(" ");
}

function checkStage(c:Contour){
  if(c.l<1 || c.r>479 || c.t<26 || c.b>238)
    throw new ContactError("Leave travel margin, reduce response or choose a length ratio closer to 1.");
}

export function compileSpan(spec:Coupling|null|undefined,parts:Part[],shots:Shot[],rest:Contour[],roots:Map<string,string>){
  if(!spec){
    if(shots.some(s=>s.lengthRatio!=null || s.secondRatio!=null))
      throw new ContactError("Name the fixed, material and moving ids in coupling before setting lengthRatio.");
    return;
  }
  if(!spec.second && shots.some(s=>s.secondRatio!=null))
    throw new ContactError("Declare a second span or omit secondRatio.");
  const {axis}=spec;
  const sections=spec.second?[spec,spec.second]:[spec];
  const find=(id:string)=>parts.findIndex(p=>p.id===id);
  const indices=[find(spec.fixed),...sections.flatMap(s=>[find(s.material),find(s.moving)])];
  const [a]=indices;
  if(new Set(indices).size!==indices.length || indices.some(k=>k<0 || parts[k].mountedOn ||
    parts[k].finish==="linework" || !rest[k].closed || Math.min(rest[k].w,rest[k].h)<3 ||
    rest[k].commands.filter(c=>c.verb==="M").length!==1))
    throw new ContactError("Use distinct root ids for every support and span. Draw each as one filled closed contour.");
  if(indices.slice(1).some(k=>/\b(?:fixed|immobile|stationary)\b/i.test(parts[k].label)))
    throw new ContactError("Keep the fixed support separate from moving or deforming parts.");
  if(shots.some(s=>s.view==="profile" || s.view==="exploded" || s.sweep || s.bend!=null || s.meet ||
      s.stopBefore || s.reshape || s.opening!=null || s.motion && s.motion!=="hold") || parts.some(p=>p.leaves))
    throw new ContactError("Drive only the length ratios. Keep all shots in the same plane.");
  const dir=Math.sign(rest[indices[2]][axis]-rest[a][axis]);
  if(indices.some((k,i)=>i && dir*(rest[k][axis]-rest[indices[i-1]][axis])<=0))
    throw new ContactError("Draw the solids in sequence along one axis. Place each material between its two supports.");
  const gap=(u:Contour,v:Contour)=>dir>0?clearance(u,v,axis):clearance(v,u,axis);
  const group=parts.map(p=>roots.get(p.id));
  const prepared=rest.slice();
  // Legacy internal inserts occasionally arrived without an attachment.
  // Only bind an unambiguous insert already centered inside one span.
  for(const [k,p] of parts.entries()){
    if(!indices.includes(k) && !p.mountedOn && /\b(?:liner|gauge mark|paint stripe)\b/i.test(p.id+" "+p.label)){
      const hosts=sections.filter(s=>{
        const h=rest[find(s.material)],d=rest[k];
        return d.x>h.l && d.x<h.r && d.y>h.t && d.y<h.b;
      });
      if(hosts.length===1)group[k]=hosts[0].material;
    }
    const host=find(group[k]!);
    if(host!==k && (p.surfaceOf || sections.some(s=>s.material===group[k])))
      prepared[k]=seatPaint(rest[host],rest[k],axis);
    if(p.surfaceOf && !sections.some(s=>s.material===p.surfaceOf))
      prepared[k]=printDetail(rest[host],prepared[k],axis,p.copies);
  }
  const links=sections.map((s,i)=>{
    const [start,m,b]=indices.slice(2*i,2*i+3);
    const shift=-dir*gap(rest[start],rest[m]);
    const seated=transformContour(rest[m],axis,shift);
    const seatEnd=-dir*gap(seated,rest[b]);
    if(Math.max(Math.abs(shift),Math.abs(seatEnd))>18)
      throw new ContactError("Draw the material touching both neighboring end faces at rest.");
    const extent=axis==="x"?seated.w:seated.h;
    const origin=seated[axis]-dir*extent/2;
    return {s,m,b,shift,seatEnd,extent,origin};
  });
  // Each link is evaluated from its rest coordinates. Carry its end
  // translation into the next link exactly once, even on reverse seek.
  const state=(ratios:number[])=>{
    const poses=new Map<number,Contour>();
    for(const [k,p] of parts.entries())if(p.surfaceOf===spec.fixed)poses.set(k,prepared[k]);
    let offset=0,anchor=rest[a];
    for(const [i,{s,m,b,shift,seatEnd,extent,origin}] of links.entries()){
      const ratio=ratios[i],response=s.response??0;
      const delta=offset+seatEnd+dir*extent*(ratio-1);
      const stretch=(c:Contour)=>{
        const bent=deform(c,rest[m],axis,ratio,response);
        return transformContour(bent,axis,offset+shift+(bent[axis]+shift-origin)*(ratio-1),ratio);
      };
      const layer=stretch(rest[m]),end=transformContour(rest[b],axis,delta);
      poses.set(m,layer);
      for(const [k,root] of group.entries()){
        if(root===s.material && k!==m)poses.set(k,printDetail(layer,stretch(prepared[k]),axis,parts[k].copies));
        if(root===s.moving)poses.set(k,transformContour(prepared[k],axis,delta));
      }
      if(Math.max(Math.abs(gap(anchor,layer)),Math.abs(gap(layer,end)))>.025 || gap(anchor,end)<-.01)
        throw new ContactError("Provide flat mating faces across the material ends. Keep the supports separated.");
      anchor=end;
      offset=delta;
    }
    for(const c of poses.values())checkStage(c);
    if(links.length>1 && gap(poses.get(links[0].m)!,poses.get(links[1].m)!)<-.01)
      throw new ContactError("Keep both material spans separated by the rigid plate.");
    return poses;
  };
  let ratios=[1,1];
  const initial=state(ratios),targets=new Map<number,Map<number,Contour>>();
  for(const [i,s] of shots.entries()){
    const next=[s.lengthRatio??ratios[0],s.secondRatio??ratios[1]];
    const changes=links.filter(({extent},j)=>Math.abs(next[j]-ratios[j])*extent>=1);
    if(!changes.length)continue;
    if(!i)throw new ContactError("Begin at rest. Set length ratios on later shots.");
    if(s.view==="wide" && changes.some(({m,b})=>[m,b].some(k=>parts[k].role==="inside"))){
      // Keep hidden working parts visible on the release stroke too.
      s.view="close";
      s.camera??="reveal";
    }
    if(!spec.second){
      const grows=next[0]>ratios[0];
      if((grows?/\b(?:shortens|contracts|compresses|gets shorter)\b/i:/\b(?:lengthens|stretches|elongates|gets longer)\b/i).test(s.caption))
        throw new ContactError("The caption contradicts the length change. Match it to the previous lengthRatio.");
    }
    state(next.map((v,j)=>(v+ratios[j])/2));
    targets.set(i,state(next));
    ratios=next;
  }
  if(!targets.size)throw new ContactError("Change lengthRatio on a later shot to show a visible working stroke.");
  return {initial,targets,a};
}
