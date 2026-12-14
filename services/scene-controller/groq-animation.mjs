// A provider-facing shorthand for exactly one new performance on the first
// beat. The native host still owns identities, authorization and validation.
const string={type:"string"};
const list=items=>({type:"array",items});
const record=(properties,required)=>({type:"object",properties,required,additionalProperties:false});
const actor=record({id:string,label:string,glyph:string,parts:list(string)},["id","label"]);
const state=record({id:string,value:string,activity:string},["id","value"]);
const route=record({from:string,to:string,label:string,group:{type:"integer"}},["from","to"]);
const cue=record({caption:string,focus:string,visible:list(string),routes:list(route),states:list(state)},["caption"]);

export const animationTool={type:"function",function:{
  name:"animate_scene",
  description:"Create a single animated explanation. Give actors stable IDs and use them in routes. All actors stay visible by default. Omit unused fields.",
  parameters:record({
    title:string,structure:{type:"string",enum:["cycle","process","network","comparison","hierarchy"]},
    actors:list(actor),cues:list(cue)
  },["title","structure","actors","cues"])
}};

export const animationHint="\nFor a new mechanism, process or cycle use the animate_scene shorthand for the first beat. Pass title, structure, actors and cues directly. Use short IDs and a few illustrated actors. Put the transfers in routes. Omit visible to keep all actors on screen. Call once, wait for confirmation, then answer in text. For other scene operations use mcp__scene__submit_beat.";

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
