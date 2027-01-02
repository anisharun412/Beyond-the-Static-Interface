import test from "node:test";
import assert from "node:assert/strict";
import {resolvePerformance,resolveCinema} from "@ls/catalog";
import {compileCue,sampleCue} from "@ls/choreography";
import {planVisual,reviewPlan} from "../services/scene-controller/src/capability-plan.ts";
import {compileRoutes} from "../services/scene-controller/src/route-plan.ts";
import {editRelationship,relationships} from "../services/scene-controller/src/relationships.ts";
import {limitBeatRepairs,directTransferEligible} from "../services/scene-controller/windows-turn.mjs";
import {spatialTool} from "../services/scene-controller/src/simulation/spatial-film.ts";

const prompt="Show an editable route diagram in 2 cues. A parcel goes from the depot to the sorter, then from the sorter to the shop.";
const proposal={title:"Parcel",actors:[{id:"a-1",label:"Depot"},{id:"b",label:"Sorter"},{id:"c",label:"Shop"}],
  cues:[{from:"a-1",to:"b",label:"Parcel"},{from:"b",to:"c"}]};
const performance=compileRoutes(proposal,2);
const scope={nodeId:"parcel",revision:4,regionId:"cue-0-a-1",cueProgress:.43};
const patch=(node,change,hit=scope)=>editRelationship(node,hit,change,"Edit the selected relationship.").content;

test("sliding contacts share a capability across names, counts and word order",()=>{
  for(const subject of ["a slide potentiometer","a potentiometer with a sliding wiper",
    "a moving contact on a linear resistive track changing output voltage"]){
    for(const n of ["4","four"]){
      const p=planVisual("Show "+subject+" in "+n+" shots.");
      assert.equal(p.renderer?.kind,"slider");
      assert.equal(p.count,4);
      assert.ok(spatialTool(p.topic).function.parameters.properties.destination);
    }
  }
  const generic=planVisual("Show how a shoe slides left along a horizontal rail in 3 shots.");
  assert.equal(generic.renderer?.kind,"rail");
  assert.ok(generic.needs.includes("slidingContact"));
  assert.ok(!generic.needs.includes("voltageDivider"));
  assert.ok(!planVisual("Show a rotary potentiometer with a rotating wiper.").needs.includes("voltageDivider"));
});

test("select the least specialized compatible renderer and review the signed axial stroke",()=>{
  assert.equal(planVisual("Show a lens in 4 shots with a close-up.").renderer.kind,"story");
  assert.equal(planVisual("Show a shoe sliding on a straight rail.").renderer.kind,"rail");
  assert.equal(planVisual("Show a linear potentiometer with an exploded view.").renderer,undefined);
  const span=planVisual("Show a cutaway of a pad compressing against a fixed support in four shots.");
  assert.equal(span.renderer.kind,"span");
  assert.ok(span.needs.includes("section"));
  const film={steps:Array(4),semantic:{plan:{coupling:{fixed:"a",moving:"b",material:"c"},
    shots:[{}, {lengthRatio:1}, {lengthRatio:1.2}, {lengthRatio:1}]}}};
  assert.throws(()=>reviewPlan(span,film),/below 1/);
  film.semantic.plan.shots[2].lengthRatio=.7;
  reviewPlan(span,film);
  assert.throws(()=>reviewPlan(planVisual("Show two pads in series compressing at a fixed support."),film),/each requested span/);
  assert.throws(()=>reviewPlan(planVisual("Show a linear potentiometer."),film),/terminals/);
  assert.equal(planVisual("Animate a handoff from station A to station B. Keep both actors visible.").network,true);
});

test("respect model inputs, formatting, scope and unsupported counts",()=>{
  for(const n of ["3","three"]){
    const plan=planVisual(prompt+" Keep all "+n+" actors visible.");
    assert.equal(plan.actorCount,3);
    assert.equal(plan.network,true);
    assert.equal(plan.count,2);
  }
  assert.throws(()=>compileRoutes(proposal,2,4),/exactly 4 persistent actors/);
  const q="Show the voltage across a linear potentiometer at 4 V in 4 shots.";
  const result=planVisual(q);
  assert.equal(result.numeric,true);
  assert.match(result.topic,/4 V/);
  for(const text of [q,prompt+" Text only.",prompt+" Use Mermaid.",prompt+" Show 4 cues.",
    "Show a slide potentiometer in 3 shots.","Show a slide potentiometer in 2.4 shots."])
    assert.equal(planVisual(text).renderer,undefined,text);
  const fresh={utterance:prompt,delegate:{director:{qualitative:true}},meter:{policy:{directScenes:true}},
    handoff:{turn:"t",revision:0,nodes:[]},submitBeat:()=>{}};
  assert.equal(directTransferEligible(fresh),true);
  for(const delta of [{scope},{revision:1},{continuation:true},{nodes:[{id:"old"}]}])
    assert.equal(directTransferEligible({...fresh,handoff:{...fresh.handoff,...delta}}),false);
});

test("network compilation validates references and count before the host and confirms the saved captions",async()=>{
  assert.throws(()=>compileRoutes({...proposal,cues:[{from:"b",to:"b"}]}),/Cue 1/);
  assert.throws(()=>compileRoutes({...proposal,actors:[...proposal.actors,proposal.actors[0]]}),/unique/);
  const beat=plan=>({version:1,beatNo:1,baseRev:0,ops:[{type:"create",alias:"lesson",content:{type:"direct_mechanism",plan}}]});
  let saved,text;
  const submit=limitBeatRepairs(async b=>{
    saved=b;return {beatNo:1,revision:1,nodeId:"parcel",refMap:{lesson:"parcel"}};
  },prompt,t=>text=t);
  assert.match((await submit(beat({...proposal,cues:[proposal.cues[0]]}))).error,/exactly 2/);
  assert.match((await submit(beat({...proposal,cues:[proposal.cues[0],{from:"b",to:"missing"}]}))).error,/Cue 2/);
  assert.equal(saved,undefined);
  await submit(beat(proposal));
  assert.deepEqual(saved.ops[0].content,{type:"spawn_performance",...performance});
  assert.equal(text,performance.cues.map(c=>c.caption).join("\n\n"));
});

test("performance selection uses the actual transfer schedule, preserves the original and edits one cue",async()=>{
  const node={id:scope.nodeId,performance};
  const hit=relationships(node,scope);
  const expected=sampleCue(compileCue(resolvePerformance(performance).cues[0]),.43,false);
  assert.deepEqual(hit.state.transfers,expected.transfers);
  assert.equal(hit.graph.edges[0].progress,expected.transfers[0]);
  assert.notEqual(hit.graph.edges[0].progress,scope.cueProgress);
  assert.equal(relationships(node,{...scope,cueProgress:undefined}).state.transfers,undefined);
  for(const bad of [{cueProgress:1.1},{cueProgress:NaN},{regionId:"cue-3-b"},{regionId:"cue-0-a"}])
    assert.equal(relationships(node,{...scope,...bad}),undefined);
  const handoff={revision:4,scope,nodes:[node]};
  let saved,answer;
  const submit=limitBeatRepairs(async b=>{saved=b;return {beatNo:1,revision:5};},"Reverse the route.",t=>answer=t,null,null,handoff);
  const beat={version:1,beatNo:1,baseRev:4,ops:[{id:node.id,type:"update",
    content:{type:"edit_relationship",change:{action:"reverseRoute"}}}]};
  assert.ok((await submit({...beat,baseRev:3})).error);
  assert.equal(saved,undefined);
  await submit(beat);
  const {type,...scene}=saved.ops[0].content;
  assert.equal(type,"spawn_performance");
  assert.equal(saved.ops[0].id,node.id);
  assert.deepEqual(scene.actors,performance.actors);
  assert.deepEqual(scene.cues[1],performance.cues[1]);
  assert.equal(performance.cues[0].routes[0].from,"a-1");
  assert.equal(scene.cues[0].routes[0].from,"b");
  assert.match(answer,/Sorter → Depot/);
  assert.equal(relationships({performance:JSON.parse(JSON.stringify(scene))},scope).graph.edges[0].to,"a-1");
});

test("ambiguous, duplicate, stale, incoming and no-op route changes fail closed",()=>{
  const p=structuredClone(performance);
  p.cues[0].routes.push({from:"a-1",to:"c"});
  const node={performance:p};
  for(const change of [{action:"reverseRoute"},{action:"reverseRoute",to:"unknown"},
    ...["b","c","a-1","missing"].map(target=>({action:"redirect",to:"b",target}))])
    assert.throws(()=>patch(node,change));
  assert.throws(()=>patch(node,{action:"reverseRoute"},{...scope,regionId:"cue-0-b"}));
  assert.throws(()=>editRelationship(node,scope,{action:"focus"},"Reverse the transfer."),/outgoing route/);
  const result=patch(node,{action:"reverseRoute",to:"b"});
  assert.deepEqual(result.cues[0].routes[1],p.cues[0].routes[1]);
  assert.equal(patch(node,{action:"focus"}).cues[0].focus,"a-1");
});

test("cinema inherits previous rows and retains cargo, artwork and camera on redirect",()=>{
  const layers=[{circle:[50,50,20],fill:"#abc"}];
  const cinema={title:"Dispatch",background:"#123",actors:proposal.actors.map(a=>({...a,layers})),
    cues:[{caption:"All"},{caption:"Pair",rows:[["a-1","b"]]},
      {caption:"Transit",camera:"track",routes:[{from:"a-1",to:"b",cargo:layers,group:1}]}]};
  assert.ok(resolveCinema(cinema));
  const node={cinema},hit={...scope,regionId:"cue-2-a-1"};
  assert.equal(relationships(node,{...hit,regionId:"cue-2-c"}),undefined);
  assert.throws(()=>patch(node,{action:"redirect",target:"c"},hit));
  cinema.cues[1].rows[0].push("c");
  const {type,...scene}=patch(node,{action:"redirect",target:"c"},hit);
  assert.equal(type,"spawn_cinema");
  assert.ok(resolveCinema(scene));
  assert.deepEqual(scene.cues[2].routes[0],{from:"a-1",to:"c",cargo:layers,group:1});
  assert.equal(scene.cues[2].camera,"track");
  assert.deepEqual(scene.actors,cinema.actors);
  assert.deepEqual(scene.cues.slice(0,2),cinema.cues.slice(0,2));
});

test("composition uses view-specific text and validates the complete layout on reparent and after",()=>{
  const node={composition:{title:"Monitor",views:["Cold","Hot"],parts:[
    {id:"row",kind:"row"},{id:"title",kind:"label",text:"Temperature",parent:"row"},
    {id:"read-out",kind:"meter",level:[10,90],text:["Low","High"],after:"title"}]}};
  const hit={regionId:"view-1-read-out"};
  assert.equal(relationships(node,hit).state.text,"High · 90%");
  assert.equal(relationships(node,{regionId:"view-1-row"}),undefined);
  const mounted=patch(node,{action:"mount",parent:"row"},hit);
  assert.equal(mounted.type,"spawn_composition");
  assert.deepEqual(mounted.parts[2],{...node.composition.parts[2],parent:"row"});
  assert.equal(patch(node,{action:"after",predecessor:null},hit).parts[2].after,undefined);
  assert.throws(()=>patch(node,{action:"mount",parent:"title"},hit));
  assert.throws(()=>patch(node,{action:"after",predecessor:"read-out"},hit));
  assert.throws(()=>patch(node,{action:"mount",parent:null},{regionId:"view-0-title"}));
});
