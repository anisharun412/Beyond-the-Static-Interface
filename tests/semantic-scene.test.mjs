import test from "node:test";
import assert from "node:assert/strict";
import {checkStudio} from "@ls/catalog";
import {compileGraph,storyboardFilm} from "../services/scene-controller/src/simulation/storyboard.ts";
import {editSelected,sampledPart} from "../services/scene-controller/src/semantic-edit.ts";
import {limitBeatRepairs} from "../services/scene-controller/windows-turn.mjs";

const input={title:"Slider",paper:"#fff",finish:"alloy",track:"#123",metal:"#b65",highlight:"#0cc",
  housing:{label:"Body",color:"#425",path:"M6 35L12 30H88L94 35V75H6Z"},
  handle:{label:"Grip",color:"#578",path:"M23 14H37V35H35V40H25V35H23Z"},
  destination:.75,highEnd:"right",introduction:"A slider sets the level on a mixing desk."};
const question="How does a slide potentiometer work? Show a cutaway.";
const hit=(progress,part="wiper")=>({nodeId:"source",revision:7,regionId:"cue-2-story-"+part,
  studioSample:{index:2,progress,entrance:1}});
const slider=()=>storyboardFilm(input,question);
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
