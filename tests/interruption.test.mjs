import test from "node:test";
import assert from "node:assert/strict";
import {resolvePerformance} from "@ls/catalog";
import {compileCue,sampleCue} from "@ls/choreography";
import {timeline,alignedProgress,restorePosition} from "../apps/desktop/src/cinematicTimeline.ts";
import {planVisual} from "../services/scene-controller/src/capability-plan.ts";
import {relationships,editRelationship} from "../services/scene-controller/src/relationships.ts";
import {routeAlternatives,comparisonSummary} from "../services/scene-controller/src/alternatives.ts";
import {limitBeatRepairs} from "../services/scene-controller/windows-turn.mjs";
import {conditions,decision,protocol,schedule,score,stimulus,tasks} from "../tools/evaluation/src/interruption.ts";
import {demonstration} from "../tools/evaluation/src/pilot-example.mjs";
import {report} from "../tools/evaluation/src/score-pilot.mjs";
import prompts from "./p2-prompts.json" with {type:"json"};

test("predeclared P2 prompts use explicit comparison capabilities without overriding other turns",()=>{
  for(const [key,kind] of Object.entries({ci:"paths",loom:"paths",wiring:"wiring",pad:"span"}))
    assert.equal(planVisual(prompts[key].prompt).renderer.kind,kind);
  for(const suffix of [" No animation."," Text only."," Use 7 cues."," Use 5 V."," Do not compare."])
    assert.equal(planVisual(prompts.ci.prompt+suffix).renderer,undefined);
  assert.equal(planVisual("Compare a potentiometer and an encoder.").renderer,undefined);
  assert.equal(planVisual("Show a linear potentiometer in four shots.").renderer.kind,"slider");
});

test("require a complete common cast, matched starts, continuity and genuine divergence",()=>{
  const {pair}=stimulus(0);
  for(const patch of [p=>p.actors.pop(),p=>p.actors.push({id:"q",label:"Extra"}),
    p=>p.alternative.pop(),p=>p.reference[0].from="p5",p=>p.reference[1].from="p0",
    p=>p.alternative=p.reference,p=>p.reference[1].to="absent"]){
    const p=structuredClone(pair);patch(p);
    assert.throws(()=>routeAlternatives(p));
  }
  assert.throws(()=>comparisonSummary(["A"],[]));
  assert.throws(()=>routeAlternatives(pair,2));
  assert.throws(()=>routeAlternatives(pair,3,5));
});

test("a paired receipt requires both committed IDs and one atomic submission",async()=>{
  const {pair}=stimulus(2);
  const beat={version:1,baseRev:0,beatNo:1,ops:[{type:"create",alias:"lesson",content:{type:"direct_mechanism",plan:pair}}]};
  let submitted=0,text;
  const run=limitBeatRepairs(async b=>{
    submitted++;
    const [a,beta]=b.ops;
    assert.equal(a.content.type,"spawn_performance");
    assert.equal(beta.cause,"@lesson");
    assert.deepEqual(beta.content.actors,a.content.actors);
    return {revision:2,beatNo:1,nodeId:"a",refMap:{lesson:"a",alternative:submitted===1?"a":"b"}};
  },prompts.loom.prompt,t=>text=t);
  const invalid=structuredClone(beat);
  invalid.ops[0].content.plan.alternative.pop();
  assert.ok((await run(invalid)).error);
  assert.equal(submitted,0);
  await run(beat);assert.equal(text,undefined);
  await run(beat);assert.match(text,/hypothetical/);
  assert.equal(submitted,2);
});

test("shared progress aligns unequal local timings and exact selected state through pause, seek and reload",()=>{
  const pair=routeAlternatives(stimulus(1).pair);
  pair[1].cues[1].caption="A slower description of the same moment. ".repeat(4);
  const channels=pair.map((p,i)=>({id:"node"+i,storageKey:"version"+i,stage:resolvePerformance(p)}));
  const plan=timeline(channels);
  assert.ok(plan.aligned);
  assert.equal(plan.steps[0].lines.length,1);
  assert.match(plan.steps[1].text,/^A · .+ B · /);
  assert.equal(plan.steps[1].text,timeline([...channels].reverse()).steps[1].text);
  assert.equal(timeline(channels.slice(0,1)).aligned,false);
  assert.equal(plan.key,timeline([...channels].reverse()).key);
  assert.deepEqual(restorePosition(plan,key=>key===plan.storage?'{"index":1,"progress":0.36}':null),{index:1,progress:.36});
  for(const p of [0,.1,.28,.39,.51,.8,.97,1]){
    const progress=channels.map(({stage},j)=>{
      const cue=compileCue(stage.cues[1]);
      const local=alignedProgress(cue,p);
      const state=relationships({performance:pair[j]},{regionId:"cue-1-p1",cueProgress:local}).state;
      assert.deepEqual(state.transfers,sampleCue(cue,local,false).transfers);
      return state.transfers[0];
    });
    assert.ok(Math.abs(progress[0]-progress[1])<1e-9);
  }
  const before=structuredClone(pair);
  const change=editRelationship({performance:pair[1]},{regionId:"cue-1-p1",cueProgress:.4},{action:"focus"},"Focus on this.");
  assert.equal(change.content.cues[1].focus,"p1");
  assert.deepEqual(pair,before);
});

test("every subject and position receives every condition evenly over 36 allocations",()=>{
  const positions=tasks.map(()=>[]),subjects=tasks.map(()=>[]),first=new Set();
  for(let slot=0;slot<36;slot++){
    const trials=schedule(slot);
    assert.equal(new Set(trials.map(t=>t.task)).size,6);
    first.add(trials.slice(0,3).map(t=>t.mode).join());
    for(const m of conditions)assert.equal(trials.filter(t=>t.mode===m).length,2);
    trials.forEach((t,i)=>{positions[i].push(t.mode);subjects[t.task].push(t.mode);});
  }
  assert.equal(first.size,6);
  for(const row of [...positions,...subjects])for(const m of conditions)
    assert.equal(row.filter(x=>x===m).length,12);
  assert.throws(()=>schedule(36));
  assert.equal(decision("motion",false,.4),.4);
  assert.equal(decision("motion",true,.4),1);
  for(const m of ["instant","replace"])assert.equal(decision(m,false,.4),1);
  for(const [i] of tasks.entries()){
    const spec=stimulus(i),scenes=routeAlternatives(spec.pair,3,6);
    assert.deepEqual(scenes[0].actors,scenes[1].actors);
    assert.ok(spec.grid(true).every((a,j)=>a.id!==spec.grid(false)[j].id));
  }
});

function session(slot,reduced=false){
  const answer=id=>({id,ms:340});
  return {slot,reduced,protocol,trials:schedule(slot).map(({task,mode})=>{
    const spec=stimulus(task),edges=spec.pair.alternative;
    return {task,mode,prediction:answer(mode==="replace"?spec.pair.reference[2].to:edges[2].to),
      tracking:answer(edges[0].to),recall:answer(edges[1].to),interruptionMs:520,delayMs:13000,
      firstMotionMs:!reduced && mode==="motion"?850:null,exposureMs:2801,hidden:false,ease:4};
  })};
}
test("the worked pilot example shows denominators, paired directions and exclusions",()=>{
  const r=demonstration();
  assert.deepEqual([r.sessions,r.standard.sessions,r.reduced.sessions,r.standardWithoutExtraPauses.sessions],[7,6,1,5]);
  assert.deepEqual(conditions.map(k=>r.standard.arms[k].correct.prediction),[6,8,10]);
  assert.deepEqual(r.standard.predictionDirection,{higher:1,same:5,lower:0});
  assert.equal(r.standard.meanWithinSessionAccuracyDifference.motionMinusInstant.prediction,1/6);
  assert.equal(r.standardWithoutExtraPauses.meanWithinSessionAccuracyDifference.motionMinusInstant.prediction,.2);
  assert.equal(r.reduced.arms.motion.medianFirstMotionMs,null);
  assert.ok(!JSON.stringify(r).includes('"task":'));
});
test("pilot scoring separates arms and accessibility, flags interruptions and rejects incomplete or duplicate exports",()=>{
  const a=session(0),b=session(2,true);
  assert.equal(score(a.trials[0]).prediction,false);
  const result=report([a,b]);
  assert.equal(result.standard.sessions,1);
  assert.equal(result.reduced.sessions,1);
  assert.equal(result.standard.meanWithinSessionAccuracyDifference.motionMinusReplace.prediction,1);
  assert.equal(result.standard.arms.motion.accuracy.tracking,1);
  assert.equal(result.reduced.arms.motion.medianFirstMotionMs,null);
  assert.throws(()=>report([a,structuredClone(a)]));
  for(const mutate of [r=>r.trials.pop(),r=>r.slot=3,r=>r.trials[0].prediction.id="p1",
    r=>r.trials[0].exposureMs=10,r=>r.name="Unexpected",r=>r.trials[1].task=5]){
    const copy=structuredClone(a);mutate(copy);assert.throws(()=>report([copy]));
  }
  a.trials[0].hidden=true;
  assert.equal(report([a]).standardWithoutExtraPauses.sessions,0);
});
