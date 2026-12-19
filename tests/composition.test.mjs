import assert from "node:assert/strict";
import test from "node:test";
import { createCatalog, parseComposition, regionRanges } from "@ls/catalog";
import { compile, compileComposition, viewTransition } from "@ls/choreography";
import { scenePrompt } from "../services/agent-runtime/src/prompt.ts";
import { chatCompletions } from "../services/scene-controller/chat-completions.mjs";
import { limitBeatRepairs } from "../services/scene-controller/windows-turn.mjs";
import { tide } from "../apps/desktop/src/tideSample.ts";

const digests = Array.from({length:13},(_,i)=>i.toString(16).repeat(64));
const catalog = await createCatalog(...digests);
const resolve = props => catalog.resolve(catalog.compositionRef,props);

test("DeepSeek UI shorthand finishes only after a matching commit and stays out of follow-ups",async()=>{
  const summary = "Switch tides to compare the water levels.";
  const payload = JSON.stringify({...tide,summary});
  const args = {messages:[{role:"user",content:"Build a tide explorer"}],tools:[{name:"mcp__scene__submit_beat"}]};
  const request = async (_,options)=>{
    const body = JSON.parse(options.body);
    if (!body.tools.some(t => t.function.name === "compose_ui"))
      return Response.json({choices:[{finish_reason:"stop",message:{content:"No shortcut"}}]});
    return Response.json({choices:[{finish_reason:"tool_calls",message:{tool_calls:[
      {id:"call:ui.1",type:"function",function:{name:"compose_ui",arguments:payload}}
    ]}}]});
  };
  const provider = revision => chatCompletions("https://example.test","fixture","deepseek-v4",request,revision);
  const send = provider(0);
  const call = async () => (await (await send(args)).json()).content[0].input;
  const beat = await call();
  assert.deepEqual(beat.ops[0].content,{...tide,type:"spawn_composition"});
  const receipt = {revision:1,beatNo:1,nodeId:"ui"};
  assert.equal(send.completeBeat(beat,{error:"invalid"}),undefined);
  const next = await call();
  assert.equal(send.completeBeat({...next,baseRev:2},receipt),undefined);
  assert.equal(send.completeBeat(await call(),receipt),summary);
  assert.equal(send.completeBeat(beat,receipt),undefined);
  assert.equal((await (await provider(1)(args)).json()).content[0].text,"No shortcut");
});

test("compositions are registered independently, and the agent example is valid",async()=>{
  const old = await createCatalog(...digests.slice(0,-1));
  assert.deepEqual(catalog.traceRef,old.traceRef);
  assert.deepEqual(catalog.refFor("diagram"),old.refFor("diagram"));
  assert.equal(old.resolve(catalog.compositionRef,tide),undefined);
  assert.equal(catalog.resolve({...catalog.compositionRef,hash:digests[0]},tide),undefined);
  const line = scenePrompt(true,false,true).split("\n").find(s=>s.startsWith("Minimal syntax example"));
  const {type,...props} = JSON.parse(line.slice(line.indexOf("{")));
  assert.equal(type,"spawn_composition");
  assert.ok(resolve(props));
  assert.doesNotMatch(scenePrompt(false,false,false),/spawn_composition/);
});

test("each selectable reading addresses its own view, including repeated text",()=>{
  const content = resolve(tide);
  const ranges = regionRanges(content,"focus");
  assert.deepEqual(regionRanges(content,"field").map(r=>r.id),["title"]);
  const text = id => {
    const {start,end} = ranges.find(r=>r.id===id);
    return content.text.slice(start,end);
  };
  assert.equal(text("view-0-height"),"0.4 m");
  assert.equal(text("view-2-height"),"2.8 m");
  assert.equal(text("view-1-range"),"Tidal range covered · 50%");
  assert.equal(text("view-2-station"),text("view-0-station"));
});

test("rejects invalid nesting, paint, executable fields, missing values and unbounded motion",()=>{
  const valid = {id:"a",kind:"body",text:"Description"};
  const art = {id:"b",kind:"art",text:"Sample",layers:[{circle:[50,50,4],fill:"#abc"}]};
  for (const part of [{...valid,after:"a"},{...valid,parent:"a"},{...valid,onClick:"run()"},
    {...valid,kind:"row"},{...valid,text:["a","b"]},{...valid,level:10},
    {...valid,kind:"meter",level:-1},{...valid,accent:"url(example)"},
    ...[{path:"M0 0 L5 5"},{fill:"url(example)"},{frames:[[0,0,0,101,200]]},{poses:[]}].map(p=>({
      ...art,layers:[{...art.layers[0],...p}]
    }))]) assert.equal(resolve({title:"Check",parts:[part]}),undefined);
  assert.equal(resolve({...tide,views:["A","B"]}),undefined);
  assert.equal(resolve({...tide,parts:[valid,valid]}),undefined);
  assert.equal(resolve({...tide,x:12}),undefined);
  assert.ok(parseComposition({title:"Check",parts:[valid,art]}).data);
});

test("compiled entry follows dependencies and obeys restore, history and reduced motion",()=>{
  const {tracks,duration} = compileComposition(tide.parts);
  assert.ok(duration>0 && duration<=1250);
  assert.equal(tracks.find(t=>t.id==="height").end,tracks.find(t=>t.id==="range").start);
  const req = {stamp:{},viewport:{w:900,h:700},sourceFrame:0,rendered:[],reducedMotion:false,
    mode:"live",next:[{id:"a",band:"focus",rect:{x:0,y:0,w:700,h:500},...resolve(tide)}]};
  const plan = compile(req);
  assert.equal(plan.tracks[0].drawingMs,duration);
  assert.ok(plan.duration>=duration);
  for (const change of [{mode:"restore"},{mode:"scrub"},{mode:"step"},{reducedMotion:true}])
    assert.equal(compile({...req,...change}).tracks[0].composition,undefined);
  assert.equal(viewTransition(true,1).duration,0);
});

test("failed compositions get actionable repair instructions without a fake receipt",async()=>{
  const submit = limitBeatRepairs(async()=>({error:"Rejected"}));
  const result = await submit({ops:[{content:{type:"spawn_composition",...tide,views:["A","B"]}}]});
  assert.match(result.error,/per view/);
  assert.equal(result.revision,undefined);
});
