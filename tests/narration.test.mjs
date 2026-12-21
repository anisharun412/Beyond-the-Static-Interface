import assert from "node:assert/strict";
import test from "node:test";
import { narrate } from "../apps/desktop/src/narration.ts";
import {timeline,restorePosition,heldCue} from "../apps/desktop/src/cinematicTimeline.ts";

function track(id,...captions){
  return {id,storageKey:"stage."+id,stage:{cues:captions.map(caption=>({caption,seconds:4}))}};
}

test("shared narration keeps distinct evidence, reads repeated signals once and holds short tracks",()=>{
  const meter=track("meter","Voltage 0 V","Voltage 3 V");
  const trace=track("trace","Tick 0 · Voltage 0 V","Current 2 mA","Steady state");
  const plan=timeline([meter,trace],{duration:24000,key:"mechanism"});
  assert.deepEqual(plan.steps.map(s=>s.text),["Tick 0 · Voltage 0 V","Voltage 3 V Current 2 mA","Steady state"]);
  assert.deepEqual(plan.steps[0].lines,[["Tick 0 · Voltage 0 V","trace"]]);
  assert.deepEqual(plan.steps.map(c=>c.start),[0,8000,16000]);
  assert.equal(plan.total,24000);
  assert.equal(plan.storage,timeline([trace,meter],plan.motion).storage);
});

test("paused review starts on the held mark only in its original node and content version",()=>{
  const plan=timeline([{...track("cache","empty","miss","replacement"),contentVersion:"v3"},track("other","a","b","c","d")]);
  const hit={nodeId:"cache",contentVersion:"v3",regionId:"cue-2-line0"};
  assert.equal(heldCue(plan,hit),2);
  for(const patch of [{nodeId:"other"},{contentVersion:"v2"},{regionId:"cue-3-line0"},{regionId:"title"}])
    assert.equal(heldCue(plan,{...hit,...patch}),undefined);
});

test("group checkpoint wins over divergent legacy tracks and excludes other versions",()=>{
  const a=track("a","first","second"),b=track("b","first","second","third");
  const plan=timeline([a,b]);
  const values=new Map([[a.storageKey,"0"],[b.storageKey,"2"]]);
  const read=k=>values.get(k)??null;
  assert.deepEqual(restorePosition(plan,read),{index:2,progress:1});
  values.set(plan.storage,'{"index":1,"progress":0.2}');
  assert.deepEqual(restorePosition(plan,read),{index:1,progress:.2});
  values.clear();
  values.set(plan.storage,'{"index":0,"progress":0.7}');
  assert.equal(restorePosition(timeline([a,{...b,storageKey:"new"}]),read),undefined);
  for(const invalid of ["-1","3","null",'{"index":1,"progress":2}','{"index":0,"progress":0}']){
    values.set(plan.storage,invalid);
    assert.equal(restorePosition(plan,read),undefined);
  }
  const motion=timeline([],{duration:6000,key:"rotor"});
  assert.deepEqual(restorePosition(motion,()=>"1500"),{index:0,progress:.25});
});

function speechFixture(t) {
  const calls = [];
  const engine = Object.assign(new EventTarget(), {
    voices: [{lang:navigator.language, localService:false}],
    getVoices() { return this.voices; },
    speak(message) { calls.push(message); },
    cancel() { calls.push("cancel"); },
  });
  let expire;
  globalThis.window = { speechSynthesis:engine, setTimeout(callback) { expire=callback; return 0; } };
  globalThis.SpeechSynthesisUtterance = class { constructor(text) {this.text=text;} };
  t.after(() => { delete globalThis.window; delete globalThis.SpeechSynthesisUtterance; });
  return {engine,calls,expire:()=>expire()};
}

test("narration waits for a local voice and acknowledges completion once", t => {
  const {engine,calls}=speechFixture(t);
  const events=[];
  const stop=narrate("Review",()=>events.push("start"),ok=>events.push(ok),1.5);
  assert.deepEqual(calls,[]);
  engine.voices.push({lang:navigator.language,localService:true});
  engine.dispatchEvent(new Event("voiceschanged"));
  assert.equal(calls[0].voice,engine.voices[1]);
  assert.equal(calls[0].rate,1.5);
  calls[0].onstart();
  calls[0].onend();
  calls[0].onerror();
  stop();
  assert.deepEqual(events,["start",true]);
  assert.equal(calls.length,1);
});

test("queued speech fails promptly and late words cannot drive the next cue", t=>{
  const {engine,calls,expire}=speechFixture(t);
  engine.voices.push({lang:navigator.language,localService:true});
  const events=[];
  const say=()=>narrate("Watch closely",()=>events.push("start"),ok=>events.push(ok),1,i=>events.push(i));
  say();
  expire();
  calls[0].onstart();
  assert.deepEqual(events,[false]);
  const stop=say(),utterance=calls.at(-1);
  utterance.onstart();
  utterance.onstart();
  utterance.onboundary({name:"word",charIndex:6});
  stop();
  utterance.onboundary({name:"word",charIndex:8});
  utterance.onend();
  assert.deepEqual(events,[false,"start",6]);
});

test("remote-only speech fails closed and a cancelled beat cannot advance", t => {
  const {engine,calls,expire}=speechFixture(t);
  const events=[];
  narrate("Private",()=>{},ok=>events.push(ok));
  expire();
  assert.deepEqual(calls,[]);
  engine.voices.push({lang:navigator.language,localService:true});
  const stop=narrate("Private",()=>{},ok=>events.push(ok));
  stop();
  calls[0].onend();
  expire();
  assert.deepEqual(events,[false]);
  assert.equal(calls[1],"cancel");
});
