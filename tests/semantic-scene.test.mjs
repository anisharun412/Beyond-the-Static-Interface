import test from "node:test";
import assert from "node:assert/strict";
import {checkStudio,createCatalog} from "@ls/catalog";
import {emptyScene} from "@ls/core";
import {SceneController} from "@ls/scene-controller";
import {batch,fixture} from "./scene-fixture.mjs";
import {compileGraph,storyboardFilm} from "../services/scene-controller/src/simulation/storyboard.ts";
import {editSelected,sampledPart} from "../services/scene-controller/src/semantic-edit.ts";
import {wiringAlternatives} from "../services/scene-controller/src/alternatives.ts";
import {relationships} from "../services/scene-controller/src/relationships.ts";
import {limitBeatRepairs} from "../services/scene-controller/windows-turn.mjs";

import {input} from "./slider-fixture.mjs";
const question="How does a slide potentiometer work? Show a cutaway.";
const hit=(progress,part="wiper")=>({nodeId:"source",revision:7,regionId:"cue-2-story-"+part,
  studioSample:{index:2,progress,entrance:1}});
const slider=()=>storyboardFilm(input,question);
test("a paraphrased slider exposes the same shared edges, position and actions",()=>{
  const scene=storyboardFilm(input,"Show a potentiometer with a sliding wiper. Move from right to left.");
  const {state,graph}=relationships({studio:scene},hit(.4));
  assert.equal(graph.selected,"wiper");
  assert.ok(graph.actions.includes("swapEnds"));
  assert.ok(graph.edges.some(e=>e.kind==="slidesAlong" && e.from==="wiper" && e.to==="rail"));
  assert.ok(graph.edges.some(e=>e.kind==="mountedOn" && e.from==="handle" && e.to==="wiper"));
  assert.ok(state.slider.positionFromLeft>sampledPart(scene,hit(.8)).slider.positionFromLeft);
});

test("the two wiring explanations share positions and produce complementary readings throughout the slide",()=>{
  const source=slider(),before=structuredClone(source);
  const [a,b]=wiringAlternatives(source);
  assert.deepEqual(source,before);
  for(const t of [0,.2,.34,.69,.91,1]){
    const [x,y]=[a,b].map(f=>sampledPart(f,hit(t)).slider);
    assert.equal(x.positionFromLeft,y.positionFromLeft);
    assert.ok(Math.abs(x.outputFraction+y.outputFraction-1)<1e-9);
  }
  for(const f of [a,b])assert.deepEqual(compileGraph(f.semantic),f);
});
test("travel and output obey the request in both directions with either wiring",()=>{
  for(const direction of ["left","right"])for(const high of ["left","right"]){
    const scene=storyboardFilm(input,question+" The "+high+" end is at higher potential. Move the wiper to the "+direction+".");
    assert.equal(scene.semantic.wiring.highEnd,high);
    const pos=t=>sampledPart(scene,hit(t)).slider;
    assert.equal(pos(.9).positionFromLeft>pos(.1).positionFromLeft,direction==="right");
    assert.equal(pos(.9).outputFraction>pos(.1).outputFraction,direction===high);
    assert.ok(scene.steps[2].includes("slides "+direction));
    assert.ok(scene.steps[3].includes(direction===high?"output rises":"output falls"));
    assert.deepEqual(compileGraph(JSON.parse(JSON.stringify(scene.semantic))),scene);
  }
});
test("a wiring edit holds the sampled contact, preserves the original and survives reopening",()=>{
  const original=slider(),before=JSON.stringify(original);
  const x=sampledPart(original,hit(.4)).slider.positionFromLeft;
  assert.ok(x>.46 && x<.48);
  for(const t of [.8,.1,.4]){
    const selected=hit(t),pose=sampledPart(original,selected).slider;
    const result=editSelected(original,selected,{action:"swapEnds"},"Swap the connections.");
    const reopened=JSON.parse(JSON.stringify(result.scene));
    assert.deepEqual(compileGraph(reopened.semantic),reopened);
    for(const phase of [.8,.4,.1]){
      const after=sampledPart(reopened,hit(phase)).slider;
      assert.ok(Math.abs(pose.positionFromLeft-after.positionFromLeft)<.00002);
      assert.ok(Math.abs(pose.outputFraction+after.outputFraction-1)<.00002);
    }
    const next=editSelected(reopened,hit(.4),{action:"slide",direction:"left"},"Slide left.").scene;
    assert.ok(sampledPart(next,hit(.9)).slider.positionFromLeft<pose.positionFromLeft);
  }
  assert.equal(JSON.stringify(original),before);
});
test("catalog-valid swapped outlines cannot be committed under the recorded part bindings",async()=>{
  const catalog=await createCatalog(...Array.from({length:14},(_,i)=>i.toString(16).repeat(64)));
  const {host,writer}=fixture();
  const controller=new SceneController(emptyScene("s"),host,writer,catalog);
  const original=slider();
  const result=await controller.submit(batch([{type:"spawn",ref:"slider",component:catalog.studioRef,props:original}]));
  const id=result.refMap.slider;
  const swapped=structuredClone(original);
  for(const frame of swapped.frames){
    const grip=frame.find(m=>m[1]==="story-handle"),contact=frame.find(m=>m[1]==="story-wiper");
    [grip[2],contact[2]]=[contact[2],grip[2]];
  }
  assert.ok(checkStudio(swapped).data);
  await assert.rejects(controller.submit(batch([{type:"update",id,props:swapped}],2,1)),/E2003/);
  const {semantic,...lost}=original;
  await assert.rejects(controller.submit(batch([{type:"update",id,props:lost}],2,1)),/E2003/);
  assert.equal(controller.snapshot().rev,1);
  const update=editSelected(original,hit(.4),{action:"swapEnds"},"Reverse the wiring.").scene;
  await controller.submit(batch([{type:"update",id,props:update}],2,1));
  assert.deepEqual(controller.snapshot().nodes.get(id).props,update);
});

test("a mounted passenger can change parent without changing the other parts",()=>{
  const story=slider().semantic.plan;
  const scene=storyboardFilm(story);
  const after=editSelected(scene,hit(.4,"handle"),{action:"mount",parent:"case"},"Mount the grip on the housing.").scene;
  assert.equal(after.semantic.plan.parts.at(-1).mountedOn,"case");
  assert.deepEqual(after.semantic.plan.parts.slice(0,-1),scene.semantic.plan.parts.slice(0,-1));
  assert.notDeepEqual(after.frames[2].find(m=>m[1]==="story-handle"),scene.frames[2].find(m=>m[1]==="story-handle"));
  assert.deepEqual(compileGraph(after.semantic),after);
  assert.throws(()=>editSelected(after,hit(.4,"handle"),{action:"mount",parent:"handle"},"Mount on itself."));
});

test("invalid attachments and missing or stale samples cannot turn into edits",async()=>{
  const scene=slider(),scope=hit(.4);
  for(const s of [{},hit(-1),hit(1.1),hit(.2,"missing"),{...scope,regionId:"cue-3-story-wiper"}])
    assert.throws(()=>editSelected(scene,s,{action:"swapEnds"},"Swap the ends."));
  const bad=structuredClone(scene);
  bad.semantic.plan.parts[3].mountedOn="handle";
  assert.ok(checkStudio(bad).error);
  const handoff={revision:7,scope,nodes:[{id:"source",studio:scene}]};
  const op={type:"update",id:"source",content:{type:"edit_relationship",change:{action:"swapEnds"}}};
  const beat={version:1,beatNo:1,baseRev:7,ops:[op]};
  let saved,answer;
  const send=limitBeatRepairs(async b=>{saved=b;return {beatNo:1,revision:8};},"Swap the terminals.",s=>answer=s,null,null,handoff);
  assert.ok((await send({...beat,baseRev:6})).error);
  assert.ok((await send({...beat,ops:[{...op,id:"other"}]})).error);
  assert.equal(saved,undefined);
  assert.equal((await send(beat)).revision,8);
  assert.equal(saved.ops[0].id,"source");
  assert.equal(saved.ops[0].content.semantic.wiring.highEnd,"left");
  assert.match(answer,/left terminal/);
});
