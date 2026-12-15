// A provider-facing shorthand for exactly one new performance on the first
// beat. The native host still owns identities, authorization and validation.
const string={type:"string"};
const list=items=>({type:"array",items});
const record=(properties,required)=>({type:"object",properties,required,additionalProperties:false});
const actor=record({id:string,label:string,glyph:string,parts:list(string)},["id","label"]);
const state=record({id:string,value:string,activity:string},["id","value"]);
const route=record({from:string,to:string,label:string,group:{type:"integer"}},["from","to"]);
const cue=record({caption:string,focus:string,visible:list(string),routes:list(route),states:list(state)},["caption"]);
const part=record({id:string,label:string,detail:string,path:{
  type:"string",description:"One SVG path using absolute M L H V Q C Z only. All coordinates 0 to 100 in the same drawing."
}},["id","label","detail","path"]);
const drawing=record({title:string,parts:list(part)},["title","parts"]);
export const figureTool={type:"function",function:{
  name:"illustrate_parts",
  description:"Draw all independent objects in ONE call. Each object in the drawings array is one illustration with selectable internal parts. Use for cutaways, anatomy and labeled cross sections.",
  parameters:record({drawings:list(drawing)},["drawings"])
}};

export function figureBeat(input,revision){
  if(!Number.isSafeInteger(revision) || revision<0 || Object.keys(input).length!==1 ||
    !Array.isArray(input.drawings) || input.drawings.length<1 || input.drawings.length>6)
    throw Error("Invalid figure envelope");
  return {version:1,beatNo:1,baseRev:revision,ops:input.drawings.map((item,i)=>{
    if(!item || typeof item.title!=="string" || !Array.isArray(item.parts) ||
      Object.keys(item).some(k=>k!=="title" && k!=="parts"))throw Error("Invalid drawing");
    return {type:"create",alias:"figure"+(i+1),content:{type:"spawn_component",title:item.title,parts:item.parts}};
  })};
}

export const animationTool={type:"function",function:{
  name:"animate_scene",
  description:"Create a single animated explanation. Give actors stable IDs and use them in routes. All actors stay visible by default. Omit unused fields.",
  parameters:record({
    title:string,structure:{type:"string",enum:["cycle","process","network","comparison","hierarchy"]},
    actors:list(actor),cues:list(cue)
  },["title","structure","actors","cues"])
}};

export const animationHint="\nFor custom illustrations with selectable parts, call illustrate_parts exactly once with all objects in the drawings array, one {title,parts} per object. Each drawing uses its own local 0 to 100 square. Draw simple bold silhouettes from back to front. Keep each part's path and explanation concise. Do not create text comparison cards for this request. For a process or cycle use animate_scene with title, structure, actors and cues directly. Use short IDs and a few illustrated actors. Put transfers in routes. Omit visible to keep all actors on screen. Wait for confirmation before answering. For other operations use mcp__scene__submit_beat.";

export function animationBeat(input,revision){
  if(!Number.isSafeInteger(revision) || revision<0 || !Array.isArray(input.actors) ||
      !Array.isArray(input.cues) || input.actors.length>24 || input.cues.length>24 ||
      Object.keys(input).some(k=>!["title","structure","actors","cues"].includes(k))){
    throw new Error("Invalid animation envelope");
  }
  const visible=input.actors.map(actor=>actor.id);
  const cues=input.cues.map(cue=>({visible,...cue}));
  return {version:1,beatNo:1,baseRev:revision,ops:[{type:"create",alias:"explanation",
    content:{type:"spawn_performance",...input,cues}}]};
}
