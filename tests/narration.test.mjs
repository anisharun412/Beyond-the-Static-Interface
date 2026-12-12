import assert from "node:assert/strict";
import test from "node:test";
import { narrate } from "../apps/desktop/src/narration.ts";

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
  const stop=narrate("Review",()=>events.push("start"),ok=>events.push(ok));
  assert.deepEqual(calls,[]);
  engine.voices.push({lang:navigator.language,localService:true});
  engine.dispatchEvent(new Event("voiceschanged"));
  assert.equal(calls[0].voice,engine.voices[1]);
  calls[0].onstart();
  calls[0].onend();
  calls[0].onerror();
  stop();
  assert.deepEqual(events,["start",true]);
  assert.equal(calls.length,1);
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
