import test from "node:test";
import assert from "node:assert/strict";
import {runDirectCache} from "@ls/simulation";
import {cases} from "./engineering-cases.mjs";
import {openingPublisher} from "../services/scene-controller/opening.mjs";
import {afterOpening,timeline} from "../apps/desktop/src/cinematicTimeline.ts";
import {cacheInput,cacheScene,verifyCache} from "../services/scene-controller/src/simulation/cache.ts";
import {chatCompletions} from "../services/scene-controller/chat-completions.mjs";
import {limitBeatRepairs} from "../services/scene-controller/windows-turn.mjs";
import {createCatalog,regionRanges} from "@ls/catalog";
import {SceneController} from "@ls/scene-controller";
import {emptyScene,replay} from "@ls/core";
import {batch,fixture} from "./scene-fixture.mjs";

const original="Cache walkthrough: How does a direct mapped CPU cache with two initially empty lines handle blocks 0, 1, 2, 1? Show hits and misses one access per step.";

test("one verified prefix advances only matching committed cues in a fresh scene",()=>{
  const openings=[];
  const turn={sceneTurn:true,handoff:{revision:0},utterance:original};
  const policy={directScenes:true};
  const offer=openingPublisher(turn,policy,p=>openings.push(p));
  const view=cacheScene(original,{history:"trail"}).views[0];
  offer("cache",view);
  assert.equal(openings.length,1);
  const [opening]=openings;
  assert.deepEqual(opening.steps.map(s=>s.readings[0].text),["Line 0  · empty","Line 0  · Block 0"]);
  const stage={studio:view,title:view.title,cues:view.steps.map(caption=>({caption}))};
  const plan=timeline([{id:"saved",stage}]);
  assert.equal(afterOpening(plan,opening),2);
  assert.equal(afterOpening(plan,{...opening,steps:opening.steps.slice(0,1)}),1);
  const changed=structuredClone(opening);
  changed.steps[1].readings[0].text="stale";
  assert.equal(afterOpening(plan,changed),0);
  assert.equal(afterOpening(plan,{...opening,title:"Other"}),0);
  for(const change of [{sceneTurn:false},{handoff:{revision:2}},{handoff:{revision:0,scope:{}}},
    {handoff:{revision:0,continuation:{}}},{utterance:"Text only. "+original}])
    openingPublisher({...turn,...change},policy,()=>assert.fail());
  openingPublisher(turn,{directScenes:false},()=>assert.fail());
});
const design={background:"#071322",hit:"#66ffdd",miss:"#ffdc9a",history:"trail",bend:.8,
  packet:[[-1,-1],[1,0],[-1,1],[-.5,0]]};
const beat={version:1,baseRev:0,beatNo:1,ops:[{type:"create",alias:"cache",content:{type:"direct_cache",plan:design}}]};

test("accept only explicit cold block traces and never silently truncate",()=>{
  assert.deepEqual(cacheInput(original),{lines:2,blocks:[0,1,2,1]});
  assert.deepEqual(cacheInput("Empty 4-line direct-mapped cache. Block sequence: [0, 4, 4, 1]."),{lines:4,blocks:[0,4,4,1]});
  for(const question of ["Text only. "+original,"Compare these caches. "+original,original.replace("empty","warm"),
    original.replace("direct mapped","set associative"),original.replace("0, 1, 2, 1","0,1,2,3,4,5,6,7"),
    original.replace("0, 1, 2, 1","1, -2"),original.replace("0, 1, 2, 1","1, 2, 3..."),
    original.replace("blocks","addresses"),original+" Repeat 3 times.",original.replace("two","12"),
    ...["0, 1, two","[0, 1","0, 1]","0, 1,","0 → two","1 then zero"].map(list=>original.replace("0, 1, 2, 1",list))])
    assert.equal(cacheInput(question),undefined,question);
});

test("recompute residents, replacements and cumulative totals independently of the agent",()=>{
  for(const example of cases.filter(c=>c.id.startsWith("cache"))){
    const input=cacheInput(example.prompt);
    const trace=runDirectCache(input);
    assert.deepEqual([[0,0],...trace.map(f=>[f.hits,f.misses])],example.expected);
    assert.deepEqual(trace.map(f=>f.slots),input.lines===2?
      [[0,null],[0,1],[2,1],[2,1]]:[[3,null,null],[0,null,null],[3,null,null],[3,null,null],[3,null,2]]);
    const {views}=cacheScene(example.prompt,design);
    assert.deepEqual(views[0].steps,views[1].steps);
    for(const [i,frame] of views[1].frames.entries()){
      assert.deepEqual(["hits","misses"].map(key=>Number(frame.find(m=>m[1]===key)[4].split(" ").at(-1))),example.expected[i]);
    }
  }
  assert.throws(()=>runDirectCache({lines:0,blocks:[0]}));
  assert.throws(()=>runDirectCache({lines:2,blocks:[.5]}));
});

test("each line remains independently selectable and incorrect rendered values fail closed",()=>{
  const {views}=cacheScene(original,design);
  assert.ok(views[0].tracks.find(t=>t.id==="exit3"));
  assert.equal(views[0].tracks.find(t=>t.id==="packet4").points[12][0],-166);
  for(const [view,key] of [[0,"line0"],[0,"victim"],[0,"mapping"],[1,"hits"],[1,"misses"],[1,"access2"],[1,"access0"],[1,"block3"]]){
    const wrong=structuredClone(views);
    wrong[view].frames[3].find(m=>m[1]===key)[4]="wrong";
    assert.throws(()=>verifyCache(cacheInput(original),wrong),/diverged/);
  }
  const early=structuredClone(views);
  early[1].frames[0].push(views[1].frames[1].find(m=>m[1]==="access0"));
  assert.throws(()=>verifyCache(cacheInput(original),early),/diverged/);
  const alternate=cacheScene(original,{history:"columns",bend:-1});
  assert.notDeepEqual(views[0].tracks,alternate.views[0].tracks);
  assert.notDeepEqual(views[1].frames,alternate.views[1].frames);
  assert.equal(alternate.summary,cacheScene(original,design).summary);
});

test("DeepSeek receives a compact design tool and cannot supply cache results",async()=>{
  let attempts=0;
  const send=chatCompletions("https://example.test","fixture","deepseek-v4",async(_,options)=>{
    const body=JSON.parse(options.body);
    assert.deepEqual(body.tools.map(t=>t.function.name),["direct_cache"]);
    assert.equal(body.tool_choice,"required");
    assert.ok(body.messages[0].content.length<900);
    return Response.json({choices:[{finish_reason:"tool_calls",message:{tool_calls:[
      {id:"d",type:"function",function:{name:"direct_cache",arguments:++attempts===1?"MALFORMED":JSON.stringify(design)}}
    ]}}]});
  },0,original);
  const res=await send({messages:[{role:"user",content:original}],system:"Auto",tools:[{name:"mcp__scene__submit_beat"}]});
  assert.deepEqual((await res.json()).content[0].input,beat);
  assert.equal(attempts,2);
  const tampered=structuredClone(beat);
  tampered.ops[0].content.plan.blocks=[99];
  for(const bad of [tampered,{...beat,baseRev:1},{...beat,ops:[...beat.ops,...beat.ops]}])
    assert.ok((await limitBeatRepairs(()=>assert.fail(),original)(bad)).error);
  assert.ok((await limitBeatRepairs(()=>assert.fail(),"Text only. "+original)(beat)).error);
  let answer;
  await limitBeatRepairs(async()=>({revision:2,beatNo:1,nodeId:"a",refMap:{cache:"a"}}),original,t=>answer=t)(beat);
  assert.equal(answer,undefined);
});

test("commit and replay one linked pair with distinct cue regions, including maximal traces",async()=>{
  const catalog=await createCatalog(...Array.from({length:14},(_,i)=>i.toString(16).repeat(64)));
  for(const prompt of [original,...cases.filter(c=>c.id.startsWith("cache")).map(c=>c.prompt),
    "An empty 6-line direct mapped cache receives blocks 1008, 1428, 1848, 2268, 2688, 3108, 3528."]){
    const {host,writer}=fixture();
    const admit=host.admit.bind(host);
    const display={epoch:"main",w:1440,h:900,boxW:620,boxH:140,bottom:24,generation:4,reducedMotion:false};
    host.admit=request=>({...admit(request),view:{display,sourceFrame:0,rendered:[]}});
    const controller=new SceneController(emptyScene("s"),host,writer,catalog);
    let answer;
    const receipt=await limitBeatRepairs(async b=>{
      const result=await controller.submit(batch(b.ops.map(({alias,content,cause})=>{
        const {type,...props}=content;
        assert.equal(type,"spawn_studio");
        return {type:"spawn",ref:alias,component:catalog.studioRef,props,...(cause && {cause:{ref:cause.slice(1)}})};
      })));
      return {revision:result.rev,beatNo:1,nodeId:result.refMap.cache,refMap:result.refMap};
    },prompt,t=>answer=t)(beat);
    assert.equal(receipt.revision,2,receipt.error);
    assert.equal(writer.ranges.length,1);
    assert.equal(answer,cacheScene(prompt,design).summary);
    const saved=await replay(emptyScene("s"),writer.ranges,2);
    const board=saved.nodes.get(receipt.nodeId);
    const content=catalog.resolve(board.component,board.props);
    const {start,end}=regionRanges(content,"focus").find(r=>r.id==="cue-3-line0");
    if(prompt===original)assert.match(content.text.slice(start,end),/Block 2.*Replace block 0/);
  }
});
