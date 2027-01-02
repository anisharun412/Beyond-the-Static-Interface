import type {Studio} from "@ls/catalog";
import type {Part,Shot} from "./storyboard.ts";
import {clearance,ContactError,transformContour,type Contour} from "./compression.ts";

export class StoryError extends Error {}
const fixed=(p:Part)=>/\b(?:fixed|stationary|immobile)\b/i.test(p.label);
const rotary=(s:Shot)=>s.motion==="rotate" || s.motion==="swing";
const linear=(s:Shot)=>s.motion==="slide" || s.motion==="press" || s.motion==="vibrate";
const words=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();

// A fixed scale and its central bearing are references, not passengers.
// Correct the common reversed parent link only for a unique pointer.
export function pointerMount(parts:Part[],shots:Shot[],prompt:string){
  if(!/\b(?:needle|pointer)\b/i.test(prompt) || !/\bfixed (?:scale|dial)\b/i.test(prompt))return;
  const named=(p:Part)=>words(p.id+" "+p.label);
  const scale=parts.find(p=>/\b(?:dial|scale|graduations|bezel)\b/.test(named(p)));
  const choices=parts.filter(p=>p!==scale && /\b(?:needle|pointer)\b/.test(named(p)) &&
    !/\b(?:pivot|bearing|tip|mark|counterweight|support)\b/.test(words(p.label)));
  if(!scale || choices.length!==1)
    throw new StoryError("Use separate part ids needle for the moving pointer and scale for the stationary dial.");
  const needle=choices[0];
  const bearing=parts.find(p=>p!==needle && p!==scale && /\b(?:pivot|bearing|fulcrum)\b/.test(named(p)));
  const markings=parts.filter(p=>p!==needle && p!==bearing && p!==scale && !fixed(p) &&
    /\b(?:tip|counterbalance|counterweight|painted end)\b/.test(named(p)));
  if(/\btip\b/i.test(prompt) && !markings.some(p=>/\b(?:tip|painted end)\b/.test(named(p))))
    throw new StoryError("Give the colored tip a separate part id and mount it on needle.");
  for(const p of [needle,scale,bearing])if(p)p.mountedOn=null;
  for(const mark of markings)mark.mountedOn=needle.id;
  const frame=parts.find(p=>p.role==="shell" && p!==scale && p!==needle && p!==bearing);
  const moving=new Set([needle.id,...markings.map(p=>p.id)]);
  const reference=new Set([scale.id,bearing?.id]);
  for(const s of shots){
    if(s.view==="wide" && frame && s===shots[0] && !s.motion)s.focus=frame.id;
    if(s.view==="exploded")continue;
    if(s.view==="close" && !s.reshape && !s.meet &&
       (s.motion==="rotate" || s.motion==="swing" || /\b(?:rotat\w+|pivots|turns|swings|spins)\b/i.test(s.caption)) &&
       (moving.has(s.focus) || reference.has(s.focus))){
      s.focus=needle.id;
      s.motion=/\bcompass\b/i.test(prompt)?"swing":s.motion==="swing"?"swing":"rotate";
      s.together=s.together?.filter(id=>!reference.has(id) && id!==needle.id);
    }
  }
  return {needle,scale,bearing};
}

// Resolve only unambiguous nouns. A shared suffix such as "shaft" is
// insufficient to distinguish an input shaft from an output shaft.
function names(parts:Part[]){
  const aliases=new Map<string,Part|null>();
  for(const p of parts){
    const label=words(p.label),noun=label.split(" ").at(-1)!;
    for(const key of [label,words(p.id),noun]){
      if(key.length<3)continue;
      if(!aliases.has(key))aliases.set(key,p);
      else if(aliases.get(key)!==p)aliases.set(key,null);
    }
  }
  return aliases;
}

// Only the controller can expand a permanent mount into a set of tracks.
// Never infer a mount between two parts merely because they meet.
export function assemblies(parts:Part[],shots:Shot[]){
  const byId=new Map(parts.map(p=>[p.id,p]));
  const roots=new Map<string,string>();
  for(const p of parts){
    const seen=new Set<string>();
    let root=p;
    while(root.mountedOn){
      const next=byId.get(root.mountedOn);
      if(!next || seen.has(root.id))
        throw new StoryError("Each mountedOn must be an existing part id. Remove circular mounts.");
      seen.add(root.id);
      root=next;
    }
    roots.set(p.id,root.id);
  }
  for(const [i,s] of shots.entries()){
    if(s.view==="exploded" || !(linear(s) || rotary(s)))continue;
    const ids=[s.focus,...s.together??[]];
    const group=new Set(ids.map(id=>roots.get(id)));
    if(group.has(undefined))continue; // checkParts reports the reference error.
    const attached=parts.filter(p=>group.has(roots.get(p.id)));
    if(attached.some(fixed))throw new StoryError("Keep fixed components stationary. Detach the moving group from fixed supports.");
    if(attached.some(p=>p.id===s.meet || p.id===s.backing || p.id===s.reveal))
      throw new StoryError("Use a separate stationary part id for the target and a separate effect outside the assembly.");
    if(s.view==="profile" && attached.some(p=>!p.profile))
      throw new StoryError("Supply profile paths for all moving parts in view "+(i+1)+", or keep the front view.");
    s.together=attached.map(p=>p.id).filter(id=>id!==s.focus);
  }
  return roots;
}

// A non-contact approach is constrained by the nearest painted surface of
// the whole assembly. A focus change does not restart an unfinished slide.
export function approaches(parts:Part[],shots:Shot[],shapes:Contour[],impacts:ReadonlySet<number>){
  const aliases=names(parts);
  const paths=new Map<number,{axis:"x"|"y";distance:number;target:number;start:number;end:number;hold:boolean}>();
  const settled=new Set<string>();
  const namedTarget=(s:Shot)=>{
    const phrase=words(s.caption).match(/\b(?:above|below|towards?|short of|clear of) (?:the )?(?:(?:stationary|still|fixed|unmoving) )?(.+)$/)?.[1];
    const key=phrase && [...aliases.keys()].filter(k=>phrase===k || phrase.startsWith(k+" ")).sort((a,b)=>b.length-a.length)[0];
    return s.stopBefore??(key?aliases.get(key)?.id:undefined);
  };
  for(const [i,s] of shots.entries()){
    const previous=paths.get(i-1);
    if(s.sweep || !s.stopBefore && (s.motion!=="slide" || impacts.has(i) || !["close","section"].includes(s.view)))continue;
    const members=[s.focus,...s.together??[]];
    const next=shots[i+1];
    const leading=next?.motion==="slide" && next.view==="close" && !impacts.has(i+1) &&
      (!s.axis || !next.axis || next.axis===s.axis) && members.length===1+(next.together?.length??0) &&
      [next.focus,...next.together??[]].every(id=>members.includes(id));
    const continuation=previous && members.length===1+(shots[i-1].together?.length??0) &&
      [shots[i-1].focus,...shots[i-1].together??[]].every(id=>members.includes(id));
    const targetName=namedTarget(s)??(continuation?parts[previous.target].id:leading?namedTarget(next):undefined);
    const target=parts.findIndex(p=>p.id===targetName);
    if(target<0 && !s.stopBefore)continue;
    if(target<0 || members.includes(parts[target].id))
      throw new StoryError("Use a stationary part id outside the assembly for stopBefore.");
    if(!["close","section"].includes(s.view) || impacts.has(i) || s.motion!=="slide" || s.reshape || s.opening!=null)
      throw new ContactError("Use stopBefore on a section or close slide without meet, opening or reshape.");
    const movers=parts.flatMap((p,k)=>members.includes(p.id)?[k]:[]);
    const focus=shapes[parts.findIndex(p=>p.id===s.focus)],surface=shapes[target];
    if(!focus)throw new StoryError("Every focus must match an existing part id exactly.");
    const axis=s.axis??(continuation?previous.axis:/\b(?:above|below|vertical\w*|down\w*|up\w*)\b/i.test(s.caption)?"y":"x");
    const sign=focus[axis]<surface[axis]?1:-1;
    if(previous && continuation && previous.axis===axis && previous.target===target && previous.distance*sign>0){
      previous.end=i;
      previous.hold=i===shots.length-1 && !/\b(?:return|retract|back)\w*\b/i.test(s.caption);
      paths.set(i,previous);
      continue;
    }
    if(!surface.closed || parts[target].finish==="linework"){
      if(!s.stopBefore)continue;
      throw new ContactError("Draw a filled boundary for the stationary clearance target.");
    }
    if(shots.some(q=>q.reshape && (members.includes(q.focus) || q.focus===parts[target].id)))
      throw new ContactError("Keep the approaching shapes rigid and use one fixed target.");
    let gap=Infinity;
    for(const k of movers){
      const c=shapes[k];
      const overlaps=axis==="y"?c.l<surface.r && c.r>surface.l:c.t<surface.b && c.b>surface.t;
      if(!overlaps || !c.closed)continue;
      const measured=sign>0?clearance(c,surface,axis):clearance(surface,c,axis);
      gap=Math.min(gap,measured-((parts[k].stroke??0)+(parts[target].stroke??0))/2);
    }
    if(!Number.isFinite(gap)){
      if(!s.stopBefore)continue;
      throw new ContactError("Align a solid moving face with the clearance target.");
    }
    const shift=Math.max(0,12-gap);
    if(shift>24 || shift && (members.some(id=>settled.has(id)) ||
      [...impacts].some(n=>[shots[n].focus,shots[n].meet,shots[n].backing,...shots[n].together??[]].some(id=>id && members.includes(id)))))
      throw new ContactError("Leave a clear starting gap in front of the whole assembly.");
    const distance=sign*Math.min(22,gap+shift-4);
    for(const k of movers){
      const rest=transformContour(shapes[k],axis,-shift*sign);
      const end=transformContour(rest,axis,distance);
      if([rest,end].some(c=>c.l<0 || c.r>480 || c.t<26 || c.b>238))
        throw new ContactError("Leave enough room at both ends of the slide.");
      shapes[k]=rest;
      settled.add(parts[k].id);
    }
    settled.add(parts[target].id);
    paths.set(i,{axis,distance,target,start:i,end:i,hold:i===shots.length-1 &&
      !/\b(?:return|retract|back)\w*\b/i.test(s.caption)});
  }
  return paths;
}

// Test local motion in the compiled result. A group pan or zoom cannot
// prove translation, and a fade cannot prove physical movement.
export function motionCritique(scene:Studio,parts:Part[],shots:Shot[],span?:ReadonlyMap<number,Contour>){
  const aliases=names(parts);
  const keys=[...aliases.keys()].sort((a,b)=>b.length-a.length).join("|");
  if(!keys)return;
  const verb="rotates?|spins?|pivots?|swings?|slides?|travels?|moves?|retracts?|advances?|vibrates?|oscillates?|bends?|flex(?:es)?|bows?|straightens?|remains fixed|stays still|stays stationary";
  const claim=new RegExp("\\b("+keys+")(?: and (?:the )?("+keys+"))? ("+verb+")\\b","g");
  const driven=new RegExp("\\b(?:drives|pushes|pulls|carries) (?:the )?("+keys+") and (?:the )?("+keys+") (?:forward|back|toward|along|together|up|down)\\b","g");
  for(const [i,s] of shots.entries()){
    if(s.view==="exploded")continue;
    const tracks=scene.tracks?.filter(t=>t.frame===i)??[];
    const caption=words(scene.steps[i]);
    const claims=[...caption.matchAll(claim),...Array.from(caption.matchAll(driven),m=>[m[0],m[1],m[2],"move"])];
    for(const m of claims){
      for(const key of [m[1],m[2]]){
        const p=aliases.get(key);
        if(!p)continue;
        const id="story-"+p.id;
        const own=tracks.find(t=>"id" in t && t.id===id);
        const group=tracks.find(t=>"members" in t && t.members.includes(id));
        const path=(frame:number)=>scene.frames[frame]?.find(mark=>mark[1]===id)?.[2];
        const flex=s.bend!=null && (s.focus===p.id || s.together?.includes(p.id));
        const morph=i>0 && (flex || s.focus===p.id && (s.reshape || s.opening!=null)) && path(i)!==path(i-1);
        const turns=(morph && p.leaves && s.opening!=null && /^pivot/.test(m[3])) ||
          [own,group].some(t=>t?.points.some(v=>Math.abs(v[2]-t.points[0][2])>.1));
        const shifts=i>0 && span?.has(parts.indexOf(p)) && path(i)!==path(i-1) ||
          s.sweep && (s.focus===p.id || s.together?.includes(p.id)) && path(i)!==path(i-1) ||
          !!own && linear(s) && own.points.some(v=>Math.hypot(v[0]-own.points[0][0],v[1]-own.points[0][1])>.1);
        const visible=(!own || own.points.some(v=>v[4]>.4)) && (!group || group.points.some(v=>v[4]>.4));
        const still=/fixed|still|stationary/.test(m[3]);
        const matches=still?!(turns || shifts || morph):/^rotat|^spin|^pivot|^swing/.test(m[3])?turns:
          /^bend|^flex|^bow|^straighten/.test(m[3])?morph:
          /^move/.test(m[3])?turns || shifts || morph:shifts;
        if(visible && matches)continue;
        throw new StoryError("Motion mismatch in cue "+(i+1)+", part "+(parts.indexOf(p)+1)+
          ". Show the named action with a visible local track or correct the caption. Use mountedOn for rigid passengers.");
      }
    }
  }
}
