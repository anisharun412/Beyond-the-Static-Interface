import type {Studio} from "@ls/catalog";
import type {Part,Shot} from "./storyboard.ts";

export class StoryError extends Error {}
const fixed=(p:Part)=>/\b(?:fixed|stationary|immobile)\b/i.test(p.label);
const rotary=(s:Shot)=>s.motion==="rotate" || s.motion==="swing";
const linear=(s:Shot)=>s.motion==="slide" || s.motion==="press" || s.motion==="vibrate";
const words=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();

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

// Test local motion in the compiled result. A group pan or zoom cannot
// prove translation, and a fade cannot prove physical movement.
export function motionCritique(scene:Studio,parts:Part[],shots:Shot[]){
  const aliases=names(parts);
  const keys=[...aliases.keys()].sort((a,b)=>b.length-a.length).join("|");
  if(!keys)return;
  const verb="rotates?|spins?|pivots?|swings?|slides?|travels?|moves?|retracts?|advances?|vibrates?|oscillates?|remains fixed|stays still|stays stationary";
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
        const morph=i>0 && s.focus===p.id && (s.reshape || s.opening!=null) && path(i)!==path(i-1);
        const turns=(morph && p.leaves && s.opening!=null && /^pivot/.test(m[3])) ||
          [own,group].some(t=>t?.points.some(v=>Math.abs(v[2]-t.points[0][2])>.1));
        const shifts=!!own && own.points.some(v=>Math.hypot(v[0]-own.points[0][0],v[1]-own.points[0][1])>.1)
          && (linear(s) || s.motion==null && p.id===s.focus);
        const visible=(!own || own.points.some(v=>v[4]>.4)) && (!group || group.points.some(v=>v[4]>.4));
        const still=/fixed|still|stationary/.test(m[3]);
        const matches=still?!(turns || shifts || morph):/^rotat|^spin|^pivot|^swing/.test(m[3])?turns:
          /^move/.test(m[3])?turns || shifts || morph:shifts;
        if(visible && matches)continue;
        throw new StoryError("Motion mismatch in cue "+(i+1)+", part "+(parts.indexOf(p)+1)+
          ". Show the named action with a visible local track or correct the caption. Use mountedOn for rigid passengers.");
      }
    }
  }
}
