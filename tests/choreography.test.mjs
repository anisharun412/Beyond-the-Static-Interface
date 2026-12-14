import assert from "node:assert/strict";
import test from "node:test";
import { compile, compileCue, sampleCue, crossing } from "@ls/choreography";
import { focusSwap } from "./focus-swap.mjs";

test("stage timing schedules traces in order and settles under reduced motion",()=>{
  const cue=compileCue({caption:"A hands off to B",routes:[{},{}]});
  assert.equal(cue.traces.length,2);
  assert.equal(sampleCue(cue,0,false).pulse,0);
  assert.equal(sampleCue(cue,cue.traces[1].start/cue.duration,false).pulse,1);
  assert.equal(sampleCue(cue,0,true).pulse,2);
  assert.ok(compileCue({caption:"X".repeat(240)}).duration>cue.duration);
  assert.equal(compileCue({caption:"Recording",seconds:3}).duration,3000);
});

test("audit focus swap clears both moving objects and the stationary third object",async()=>{
  const {tracks}=await focusSwap();
  const [a,b,c]=tracks;
  assert.ok(crossing(a.from,a.to,b.from,b.to));
  assert.equal(a.start,b.start);
  assert.equal(a.duration,b.duration);
  assert.ok(a.route && b.route);
  for(const t of [a,b]){
    assert.deepEqual(t.route[0],t.from);
    assert.deepEqual(t.route.at(-1),t.to);
    assert.ok(t.route.every(p=>p.opacity===1),"both objects stay visible");
  }
  for(let i=1;i<a.route.length;i++){
    assert.equal(crossing(a.route[i-1],a.route[i],b.route[i-1],b.route[i]),false);
    for(const t of [a,b])assert.equal(crossing(t.route[i-1],t.route[i],c.from,c.to),false);
  }
  for(const t of (await focusSwap(true)).tracks){
    assert.equal(t.from.x,t.to.x);
    assert.equal(t.from.y,t.to.y);
  }
});

const stamp = { version: 1, sessionId: "view", viewEpoch: "epoch", candidateId: "a",
  baseRev: 3, displayGeneration: 4, layoutGeneration: 7 };
const card = (id, props = {}) => ({ id, text: id, rect: { x: 200, y: 100, w: 200, h: 100 },
  band: "field", ...props });
const sample = item => ({ item, pose: { ...item.rect, opacity: 1, contentMorph: Number(item.band === "focus") },
  velocity: {} });
const plan = (next, rendered = [], options = {}) => compile({ stamp, sourceFrame: 12,
  viewport: { w: 900, h: 600 }, reducedMotion: false, mode: "live", next, rendered, ...options });

test("a full-height obstruction forces a hidden reposition, never a visible crossing",()=>{
  const wall=card("wall",{rect:{x:400,y:0,w:100,h:600}});
  const left=card("moving",{rect:{x:10,y:200,w:200,h:100}});
  const right=card("moving",{rect:{...left.rect,x:600}});
  const transition=plan([right,wall],[left,wall].map(sample));
  const {route}=transition.tracks.find(t=>t.item.id==="moving");
  assert.deepEqual(route.map(p=>p.opacity),[1,0,0,1]);
  assert.deepEqual(route.map(p=>p.x),[10,10,600,600]);
});

test("drawing motion shares scene time, holds still on reflow and settles on scrub",()=>{
  const drawings=["a","b","c","d"].map((id,i)=>card(id,{kind:"portal",causeOf:"abc"[i-1]}));
  for (const mode of ["restore","live"]) {
    const motion=plan(drawings,[],{mode});
    assert.ok(!motion.overBudget);
    motion.tracks.forEach((t,i)=>{
      assert.ok(t.drawingMs>0 && t.start+t.drawingMs<=motion.duration);
      if(i) assert.ok(t.start>motion.tracks[i-1].start);
    });
  }
  for(const policy of [{mode:"step"},{mode:"scrub"},{reducedMotion:true}])
    assert.ok(plan(drawings,[],policy).tracks.every(t=>!t.drawingMs));
  assert.ok(plan(drawings,drawings.map(sample)).tracks.every(t=>!t.drawingMs));
});

test("stages reveal in causal order, comparisons together, no stagger for reduced motion or scrubbing", () => {
  const scene = relation => card("a", {band:"focus",story:{relation,stages:[{},{}]}});
  const flow = plan([scene("sequence")]);
  const [a,b] = flow.tracks[0].reveal;
  assert.ok(b.start > a.start);
  assert.ok(flow.duration >= b.start + b.duration);
  const comparison = plan([scene("compare")]).tracks[0].reveal;
  assert.deepEqual(comparison[0],comparison[1]);
  for (const option of [{reducedMotion:true},{mode:"scrub"},{mode:"step"}])
    assert.equal(plan([scene("sequence")],[],option).tracks[0].reveal,undefined);
});

test("anchor entry, causal onset and restore are deterministic", () => {
  const a = card("a"), b = card("b", { causeOf: "a" });
  const p = plan([b,a]);
  assert.deepEqual(p, plan([a,b]));
  assert.deepEqual(p.stamp, stamp);
  assert.equal(p.sourceFrame, 12);
  assert.equal(p.tracks[0].from.w, 184);
  assert.equal(p.tracks[1].from.w, a.rect.w);
  assert.equal(p.tracks[1].start, Math.round(p.tracks[0].duration * .6));
  assert.equal(plan([a,b], [], { mode: "restore" }).tracks[1].start, 0);
  assert.throws(() => plan([b, { ...a, causeOf: "b" }]), /Cyclic/);
  assert.throws(() => plan([a,a]), /Duplicate/);
});

test("reserve stable IDs before sorted one-to-one duplicate matches", () => {
  const copy = id => card(id, { text: "same" });
  const p = plan(["y","x","a","z"].map(copy), ["c","a","b"].map(copy).map(sample));
  assert.deepEqual(p.tracks.map(t => [t.previous?.id,t.item.id,t.verb]), [
    ["a","a","hold"], ["b","x","morph"], ["c","y","morph"], [undefined,"z","materialize"],
  ]);
  const [morph] = plan([card("a")], [sample(copy("a"))]).tracks;
  assert.equal(morph.verb, "morph");
  assert.notEqual(morph.from.contentMorph, morph.to.contentMorph);
});

test("interruptions carry the sampled pose and speed into the next move", () => {
  const s = sample(card("a"));
  s.pose.x = 39;
  s.pose.contentMorph = .38;
  s.velocity.x = -48;
  const focus = card("a", { band: "focus" });
  const [advance] = plan([focus],[s]).tracks;
  assert.equal(advance.verb, "advance");
  assert.deepEqual(advance.from, s.pose);
  assert.equal(advance.velocity.x, -48);
  assert.equal(advance.to.contentMorph, 1);
  assert.equal(plan([s.item], [sample(focus)]).tracks[0].verb, "recede");
  assert.equal(plan([s.item], [s]).tracks[0].verb, "regroup");
  const [exit] = plan([], [s]).tracks;
  assert.equal(exit.verb, "contract");
  assert.equal(exit.to.opacity, 0);
  assert.equal(exit.to.y + exit.to.h, 0);
  const left = plan([], [{ ...s, pose: { ...s.pose, y: 280 } }]).tracks[0];
  assert.equal(left.to.x + left.to.w, 0);
});

test("reduced motion suppresses travel and caps every transition", () => {
  const a = card("a"), b = card("b");
  const p = plan([{ ...a, band: "focus", rect: { ...a.rect, x: 501 } }, card("c")],
    [sample(a), sample(b)], { reducedMotion: true });
  for (const t of p.tracks) {
    assert.ok(t.duration <= 120);
    assert.equal(t.from.x, t.to.x);
    assert.ok(Math.abs(t.from.y - t.to.y) <= 4);
  }
  assert.ok(p.tracks[0].pulse);
});

test("long causal chains flag overruns and exploration bypasses familiarity", () => {
  const chain = Array.from({ length: 12 }, (_,i) =>
    card(String(i), { text: "x".repeat(2000), causeOf: i ? String(i-1) : undefined }));
  const live = plan(chain);
  assert.ok(live.overBudget);
  assert.ok(plan(chain, [], { exposureRatio: 10 }).duration < live.duration);
  for (const mode of ["step","scrub"]) {
    const p = plan(chain, [], { mode, exposureRatio: 10 });
    assert.equal(p.duration, live.duration);
    assert.equal(p.overBudget, false);
  }
  assert.throws(() => plan(chain, [], { speed: 0 }), /policy/);
});

test("a resize during a prose crossfade retains the outgoing text", () => {
  const old = card("a", { text: "Original" }), updated = card("a", { text: "Revised" });
  const [first] = plan([updated], [sample(old)]).tracks;
  assert.equal(first.back.text, "Original");
  const middle = { ...sample(updated), pose: { ...first.to, contentMorph: .4 }, back: first.back };
  const [resized] = plan([{ ...updated, rect: { ...updated.rect, w: 300 } }], [middle]).tracks;
  assert.equal(resized.from.contentMorph, .4);
  assert.equal(resized.back.text, "Original");
  const [promoted] = plan([{ ...updated, band: "focus" }], [sample(old)]).tracks;
  assert.equal(promoted.back.text, "Original");
  assert.throws(() => plan([updated], [], { speed: Number.MIN_VALUE }), /duration/);
});
