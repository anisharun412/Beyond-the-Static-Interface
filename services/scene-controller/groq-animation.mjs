// A provider-facing shorthand for exactly one new performance on the first
// beat. The native host still owns identities, authorization and validation.
const string={type:"string"};
const list=items=>({type:"array",items});
const record=(properties,required)=>({type:"object",properties,required,additionalProperties:false});
const actor=record({id:string,label:string,glyph:{type:"string",maxLength:8},
  parts:list({type:"string",enum:["core","ring","blades","rays","wave","stack","vessel","filament","plate","signal","orbit"]})},["id","label"]);
const state=record({id:string,value:string,activity:{type:"string",enum:["active","idle","blocked","rising","falling"]}},["id","value"]);
const route=record({from:string,to:string,label:string,group:{type:"integer"}},["from","to"]);
const cue=record({caption:string,focus:string,visible:list(string),routes:list(route),states:list(state)},["caption"]);
const part=record({id:string,label:string,detail:string,
  parent:{type:"string",description:"Earlier part ID whose movement carries this part."},
  after:{type:"string",description:"Wait for this earlier part ID to finish moving."},
  motion:{type:"string",enum:["spin","reverse","swing","press","lift","pulse","flow","glow"]},path:{
  type:"string",description:"One SVG path using absolute M L H V Q C Z only. All coordinates 0 to 100 in the same drawing."
}},["id","label","detail","path"]);
const drawing=record({title:string,parts:list(part),afterDrawing:{type:"integer",minimum:1,maximum:5,
  description:"One-based index of the preceding drawing which triggers this object. Omit for independent objects."}},["title","parts"]);
export const figureTool={type:"function",function:{
  name:"illustrate_parts",
  description:"Draw all objects in ONE call. Use for cutaways, clickable parts, nested moving mechanisms and causal motion across drawings. Set parent, motion and after on individual parts. Use afterDrawing for a signal between objects.",
  parameters:record({drawings:list(drawing)},["drawings"])
}};

export function figureBeat(input,revision){
  if(!Number.isSafeInteger(revision) || revision<0 || Object.keys(input).length!==1 ||
    !Array.isArray(input.drawings) || input.drawings.length<1 || input.drawings.length>6)
    throw Error("Invalid figure envelope");
  return {version:1,beatNo:1,baseRev:revision,ops:input.drawings.map((item,i)=>{
    if(!item || typeof item.title!=="string" || !Array.isArray(item.parts) ||
      Object.keys(item).some(k=>!["title","parts","afterDrawing"].includes(k)))throw Error("Invalid drawing");
    const cause=item.afterDrawing;
    if(cause!==undefined && (!Number.isSafeInteger(cause)||cause<1||cause>i))throw Error("Invalid predecessor");
    return {type:"create",alias:"figure"+(i+1),...(cause!==undefined && {cause:"@figure"+cause}),
      content:{type:"spawn_component",title:item.title,parts:item.parts}};
  })};
}

export const animationTool={type:"function",function:{
  name:"animate_scene",
  description:"Call first to explain how something moves or changes across stages, including a cycle, even for a brief explanation. Give actors stable IDs and use them in routes. All actors stay visible by default. Omit unused fields.",
  parameters:record({
    title:string,structure:{type:"string",enum:["cycle","process","network","comparison","hierarchy"]},
    actors:list(actor),cues:list(cue)
  },["title","structure","actors","cues"])
}};

export const animationHint="\nFor custom illustrations, nested moving parts and interactions between drawn objects, call illustrate_parts once with all drawings. Put parent, motion and after on parts. Set afterDrawing:1 on the second drawing if triggered by the first. Omit unused fields. Draw bold silhouettes back to front in a local 0 to 100 square. For other operations use mcp__scene__submit_beat. In Auto, if asked how something moves from one place or state to another, call animate_scene BEFORE writing. For a cycle, close the route back to the start. A request for brevity means a compact scene and a short summary after confirmation. Respect explicit text-only requests and answer simple facts directly.";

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
