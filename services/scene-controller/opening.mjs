import {cacheInput,cacheScene} from "./src/simulation/cache.ts";
import {likelySystem} from "./src/simulation/index.ts";
import {InvalidSimulation} from "@ls/simulation";

// Only the broker can publish a preview. Copy already checked labels, never
// drawing instructions, tool arguments, prompts, or a partial provider body.
export function openingFrom(source,view){
  const cues=view.cues??view.steps;
  if(!cues || cues.length<2)return;
  const steps=cues.slice(0,Math.min(2,cues.length-1)).map((cue,i)=>{
    if(source==="lesson")return {caption:cue.caption,
      readings:cue.states.map(s=>({key:s.id,text:s.id+" "+s.value}))};
    const prefix=source==="cache"?/^line\d+$/:/^v-/;
    return {caption:cue,readings:view.frames[i]
      .filter(m=>m[0]==="text" && prefix.test(m[1]))
      .map(m=>({key:m[1],text:m[4]}))};
  });
  const label=(v,n)=>typeof v==="string" && v.trim() && v.length<=n && !/\p{Cc}/u.test(v);
  if(!label(view.title,96) || steps.some(s=>!label(s.caption,240) || !s.readings.length ||
    s.readings.length>6 || s.readings.some(r=>!label(r.key,48) || !label(r.text,128))))return;
  return {source,title:view.title,steps};
}

export function openingPublisher({sceneTurn,handoff,utterance},policy,publish){
  if(!sceneTurn || !policy.directScenes || handoff.revision!==0 || handoff.scope ||
     handoff.continuation || handoff.nodes?.length || likelySystem(utterance))return;
  let sent=false;
  const offer=(source,view)=>{
    if(sent)return;
    const opening=openingFrom(source,view);
    if(opening){
      sent=true;
      publish(opening);
    }
  };
  if(cacheInput(utterance)){
    // Full simulation and independent verification run before the network call.
    try{offer("cache",cacheScene(utterance,{}).views[0]);}
    catch(error){
      // A rejected local layout cannot authorize a preview. The ordinary
      // design request still gets its own validation and repair allowance.
      if(!(error instanceof InvalidSimulation))throw error;
    }
  }
  return offer;
}
