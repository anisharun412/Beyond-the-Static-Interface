import type { Stage } from "./index.ts";
import { verifyPortal } from "./portal.ts";

// Rows are relative groupings. Absolute positions belong to the renderer.
// The cue prefix makes "this one, now" unambiguous even if an actor recurs.
export function stageRegions(stage: Stage) {
  const regions = [{id:"title",role:"heading",text:stage.title}];
  const labels = new Map(stage.actors.map(a=>[a.id,a.label]));
  stage.cues.forEach((cue,i)=>{
    regions.push({id:"cue-"+i,role:"paragraph",text:cue.caption});
    for(const id of cue.rows.flat()) if(id!=="-") {
      regions.push({id:"cue-"+i+"-"+id, role:"button", text:labels.get(id)!});
    }
  });
  return regions;
}

export function verifyStage(stage:Stage) {
  if (new TextEncoder().encode(JSON.stringify(stage)).length>24576) return false;
  const actors=new Set(stage.actors.map(a=>a.id));
  const used=new Set<string>();
  if (actors.size!==stage.actors.length || stage.actors.some(a=>a.layers && !verifyPortal({layers:a.layers}))) return false;
  for (const cue of stage.cues) {
    const ids=cue.rows.flat().filter(id=>id!=="-");
    const visible=new Set(ids);
    if (!ids.length || visible.size!==ids.length || ids.some(id=>!actors.has(id)) ||
        (cue.focus && !visible.has(cue.focus))) return false;
    if (cue.shot && (ids.length!==1 || !stage.actors.find(a=>a.id===ids[0])?.layers)) return false;
    for (const id of ids) used.add(id);
    for (const {from,to} of cue.routes ?? []) {
      if (from===to || !visible.has(from) || !visible.has(to)) return false;
    }
  }
  return used.size===actors.size;
}
