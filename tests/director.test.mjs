import test from "node:test";
import assert from "node:assert/strict";
import {compileExplanation,wantsDirector} from "../services/scene-controller/src/explanation-director.ts";
import {checkGraph} from "../services/scene-controller/src/graph-check.ts";
import {createDelegator} from "../services/scene-controller/delegation.mjs";
import {openingPublisher} from "../services/scene-controller/opening.mjs";
import {createTurnMeter} from "../services/scene-controller/turn-meter.mjs";
import {chatCompletions} from "../services/scene-controller/chat-completions.mjs";
import {limitBeatRepairs} from "../services/scene-controller/windows-turn.mjs";
import {timeline} from "../apps/desktop/src/cinematicTimeline.ts";
import {createCatalog,regionRanges} from "@ls/catalog";
import {SceneController} from "@ls/scene-controller";
import {verifyPlan} from "../services/scene-controller/src/gate.ts";
import {emptyScene,replay} from "@ls/core";
import {batch,fixture} from "./scene-fixture.mjs";

const prompt="Dry run Kahn's algorithm on the graph A → B.";
const plan={title:"Topological order",objective:"Find an order that respects A → B.",structure:"process",
  actors:[{id:"ready",label:"Ready",initial:"[A]"},{id:"degreeB",label:"Incoming to B",initial:"1"},
          {id:"order",label:"Order",initial:"[]"}],
  code:["order.append(ready.pop())","degreeB -= 1","if degreeB == 0: ready.push(B)","order.append(ready.pop())"],
  steps:[
    {line:1,focus:"order",narration:"Only A has no prerequisites, so emit it.",changes:[{id:"order",value:"[A]"},{id:"ready",value:"[]"}],transfer:{from:"ready",label:"emit A"}},
    {line:2,focus:"degreeB",narration:"Removing the edge leaves B with no prerequisites.",changes:[{id:"degreeB",value:"0"}]},
    {line:3,focus:"ready",narration:"B can now enter the queue.",changes:[{id:"ready",value:"[B]"}]},
    {line:4,focus:"order",narration:"Emit B last to satisfy the edge from A.",changes:[{id:"ready",value:"[]"},{id:"order",value:"[A, B]"}]}
  ]};
const beat=p=>({version:1,baseRev:0,beatNo:1,ops:[{type:"create",alias:"lesson",content:{type:"direct_explanation",plan:p}}]});

test("one plan commits two addressable, replayable views with the same values and one narration",async()=>{
  const catalog=await createCatalog(...Array.from({length:14},(_,i)=>i.toString(16).repeat(64)));
  const {host,writer}=fixture();
  const admit=host.admit.bind(host);
  const display={epoch:"main",w:1440,h:900,boxW:620,boxH:140,bottom:24,generation:4,reducedMotion:false};
  host.admit=request=>({...admit(request),view:{display,sourceFrame:0,rendered:[]}});
  const controller=new SceneController(emptyScene("s"),host,writer,catalog);
  const commit=writer.commit.bind(writer);
  writer.commit=write=>{
    assert.deepEqual(write.gate.plan.tracks.map(t=>t.item.band),["focus","focus"]);
    return commit(write);
  };
  const {ops}=compileExplanation(plan);
  const receipt=await controller.submit(batch(ops.map(({alias,content,cause})=>{
    const {type,...props}=content;
    return {type:"spawn",ref:alias,component:type==="spawn_trace"?catalog.traceRef:catalog.performanceRef,
      props,...(cause && {cause:{ref:cause.slice(1)}})};
  })));
  assert.equal(receipt.rev,2);
  assert.equal(writer.ranges.length,1);
  const scene=await replay(emptyScene("s"),writer.ranges,2);
  for(const focusId of scene.nodes.keys()){
    const restored=await verifyPlan(scene,catalog,{display,sourceFrame:0,rendered:[],focusId},
      "restored",5,2,"0".repeat(64),true);
    assert.deepEqual(restored.plan.tracks.map(t=>t.item.band),["focus","focus"]);
  }
  const tracks=[...scene.nodes.values()].map(n=>{
    const resolved=catalog.resolve(n.component,n.props);
    assert.ok(regionRanges(resolved,"focus").length>3);
    return {stage:resolved.stage,id:n.id,storageKey:n.id};
  });
  assert.deepEqual(timeline(tracks).steps.map(s=>s.text),plan.steps.map(s=>s.narration));
  const [main,trace]=tracks;
  const expected=[["[]","1","[A]"],["[]","0","[A]"],["[B]","0","[A]"],["[]","0","[A, B]"]];
  assert.deepEqual(main.stage.cues.map(c=>c.states.map(v=>v.value)),expected);
  assert.deepEqual(trace.stage.trace.frames.map(f=>f.variables.map(v=>v.value)),expected);
});

test("Kahn validation checks each prefix and blocks a queued winner before any write",async()=>{
  const stale=structuredClone(plan);
  stale.steps.at(-1).changes.shift();
  const submit=limitBeatRepairs(()=>assert.fail(),prompt);
  assert.match((await submit(beat(stale))).error,/Remove emitted/);
  const blocked=structuredClone(plan);
  blocked.steps[0].changes[0].value="[B]";
  assert.throws(()=>compileExplanation(blocked,prompt),/predecessors/);
  assert.throws(()=>compileExplanation(plan,"Kahn on A -> B -> C"),/Finish processing/);
  assert.doesNotThrow(()=>compileExplanation(plan,prompt));
});

test("graph checks accept alternative tie orders and distinguish cyclic from unfinished work",()=>{
  const frame=(ready,order)=>({variables:[{name:"ready",value:ready},{name:"order",value:order}]});
  const graph="Kahn on X -> Z, Y -> Z";
  for(const prefix of [["X","Y"],["Y","X"]]){
    const [a,b]=prefix;
    checkGraph(graph,[frame("["+prefix+"]","[]"),frame("["+b+"]","["+a+"]"),
      frame("[Z]","["+prefix+"]"),frame("[]","["+prefix+",Z]")]);
  }
  assert.throws(()=>checkGraph(graph,[frame("[Z]","[X]")]),/blocked/);
  assert.throws(()=>checkGraph(graph,[frame("[]","[X,Y,ghost,Z]")]),/only vertices/);
  checkGraph(graph+" plus isolated vertex V",[frame("[]","[V,X,Y,Z]")]);
  assert.throws(()=>checkGraph(graph,[frame("[]","[X,Y]"),frame("[]","[Y,X,Z]")]),/Keep/);
  checkGraph("Kahn on X -> Y -> X",[frame("[]","[]")]);
});

test("director rejects broken identities, line references, duplicate speech and stale plans before submit",async()=>{
  for(const change of [p=>p.actors[1].id="ready",p=>p.steps[1].focus="unknown",p=>p.steps[2].line=8,
    p=>p.steps[0].transfer.from="order",p=>p.steps[1].changes.push(p.steps[1].changes[0]),
    p=>p.steps[2].narration=p.steps[1].narration,p=>p.steps[0].changes[0].id="x"]){
    const p=structuredClone(plan);change(p);
    assert.ok((await limitBeatRepairs(()=>assert.fail())(beat(p))).error);
  }
  assert.ok((await limitBeatRepairs(()=>assert.fail())({...beat(plan),baseRev:4})).error);
  assert.ok((await limitBeatRepairs(()=>assert.fail(),"Text only. "+prompt)(beat(plan))).error);
  const reject=limitBeatRepairs(()=>assert.fail());
  for(let i=0;i<3;i++)await reject(beat({}));
  assert.match((await reject(beat(plan))).error,/limit/);
});

test("DeepSeek uses a single director tool and repairs invalid transport JSON without replaying it",async()=>{
  assert.ok(wantsDirector(prompt));
  assert.equal(wantsDirector("Explain the algorithm in one sentence."),false);
  assert.equal(wantsDirector("Briefly explain merge sort."),false);
  for(const s of ["Hi","Explain binary search","Text only. "+prompt,"Simulate a cache algorithm","Show a Mermaid graph"])
    assert.equal(wantsDirector(s),false);
  let requests=0;
  const send=chatCompletions("https://example.test","fixture","deepseek-v4",async(_,opts)=>{
    const body=JSON.parse(opts.body);
    assert.deepEqual(body.tools.map(t=>t.function.name),["direct_explanation"]);
    assert.equal(body.tool_choice,"required");
    assert.doesNotMatch(opts.body,/BROKEN/);
    return Response.json({choices:[{finish_reason:"tool_calls",message:{tool_calls:[
      {id:"call",type:"function",function:{name:"direct_explanation",arguments:++requests===1?"BROKEN":JSON.stringify(plan)}}
    ]}}]});
  },0,prompt);
  const response=await (await send({messages:[{role:"user",content:prompt}],system:"Auto",tools:[{name:"mcp__scene__submit_beat"}]})).json();
  assert.equal(requests,2);
  assert.deepEqual(response.content[0].input,beat(plan));
});

test("staging only decorates existing identities and cannot change the narration or computation",async()=>{
  const cast=plan.actors.map(({id})=>({id,glyph:"Q",parts:["stack"]})).reverse();
  for(const actors of [cast,cast.slice(1),[...cast.slice(1),cast[1]]]){
    const config={protocol:"openai",endpoint:"https://example.test",model:"deepseek-v4",sceneTurn:true,
      signal:new AbortController().signal,utterance:prompt+" Animate each step.",
      handoff:{revision:0,turn:"turn"},sessionId:"session",key:"fixture"};
    const meter=createTurnMeter({...config,request:async()=>Response.json({choices:[{
      finish_reason:"tool_calls",message:{tool_calls:[{type:"function",function:{name:"propose_staging",
        arguments:JSON.stringify({structure:"network",actors})}}]}}]})});
    const previews=[];
    const offer=openingPublisher(config,meter.policy,v=>previews.push(v));
    const delegate=createDelegator({...config,meter,offer});
    let actual;
    await limitBeatRepairs(async b=>{actual=b;return {};},config.utterance,undefined,meter,delegate)(beat(plan));
    const original=compileExplanation(plan).ops;
    assert.equal(previews.length,1);
    assert.equal(previews[0].source,"lesson");
    assert.equal(previews[0].steps[0].caption,original[0].content.cues[0].caption);
    if(actors===cast){
      assert.equal(actual.ops[0].content.structure,"network");
      assert.deepEqual(actual.ops[0].content.cues,original[0].content.cues);
      assert.deepEqual(actual.ops[1],original[1]);
      assert.deepEqual(actual.ops[0].content.actors.map(a=>a.id),plan.actors.map(a=>a.id));
    }else assert.deepEqual(actual.ops,original);
    assert.equal(meter.report().attempts[0].outcome,actors===cast?"accepted":"fallback");
  }
});

test("only the matching two-object receipt releases the director answer",async()=>{
  const receipt={revision:2,beatNo:1,nodeId:"a",refMap:{lesson:"a",trace:"b"}};
  for(const patch of [{error:"declined"},{beatNo:2},{nodeId:"other"},{revision:1},{refMap:{lesson:"a",trace:"a"}},{}]){
    let answer;
    await limitBeatRepairs(async b=>{
      assert.deepEqual(b.ops.map(op=>op.content.type),["spawn_performance","spawn_trace"]);
      return {...receipt,...patch};
    },prompt,text=>{answer=text;})(beat(plan));
    if(Object.keys(patch).length)assert.equal(answer,undefined);
    else assert.equal(answer,compileExplanation(plan).summary);
  }
});
