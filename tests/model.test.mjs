import test from "node:test";
import assert from "node:assert/strict";
import {executeModel,parseModel} from "@ls/simulation";
import {circuit,cache,cooling} from "./model-fixtures.mjs";
import {drawModel} from "../services/agent-runtime/src/author.ts";
import {auditModel,simulateModel} from "../services/scene-controller/src/simulation/model.ts";

const run=input=>executeModel(parseModel(input));
test("cue direction claims follow the measured step, including a hold and reversal",()=>{
  const model={...cooling,signals:[{key:"T",label:"Pressure"},{key:"gap",label:"Outlet pressure"}],
    next:{T:"T-2"},derive:{gap:"abs(T-87)"},checks:["T>0"],
    steps:["Initial state","Pressure falls while outlet pressure rises to {gap}",
      "Outlet pressure stays constant","Outlet pressure falls to {gap}"]};
  const result=run(model);
  assert.deepEqual(result.steps,["Initial state","Pressure 88 · Outlet pressure 1",
    "Outlet pressure stays constant","Pressure 84 · Outlet pressure 3"]);
  assert.equal(run({...model,steps:["Start","Pressure rises if the pump restarts"]}).steps[1],"Pressure rises if the pump restarts");
});

test("explicit cooling half-lives are independent of the submitted recurrence and survive fallback",()=>{
  const question="Cooling a hot part. It starts at 90 C in a room at 20 C. Halve the temperature difference each minute. Show temperature and difference at 0, 1, 2 and 3 minutes.";
  const check=(p,q=question)=>simulateModel({...cooling,...p},undefined,true,q);
  const wrong={next:{T:"T-0.3"}};
  assert.throws(()=>check(wrong),/Incorrect cooling at 1 min/);
  assert.throws(()=>check({...wrong,art:undefined}),/Incorrect cooling/);
  assert.throws(()=>check({derive:{gap:"T-room-1"}}),/Incorrect cooling/);
  assert.throws(()=>check({},question.replace("90 C","92 C")),/Incorrect cooling/);
  assert.throws(()=>check({},question.replace("each minute","every 2 minutes")),/Incorrect cooling/);
  check({},question.replace("each minute","every 2 minutes").replace("1, 2 and 3","2, 4 and 6"));
  check(wrong,question.replace("Halve","Do not halve"));
  check({signals:cooling.signals.slice(0,1)},question.replace(" and difference",""));
  const drawn=check({}),plain=check({art:undefined});
  assert.equal(drawn.views[0].title,plain.views[0].title);
  assert.deepEqual(drawn.views[0].steps,drawn.views[1].steps);
});

test("explicit RC sample times and SI current are checked independently of the model",()=>{
  const prompt="How does a 1 kOhm resistor charge a 1000 microfarad capacitor from zero under a 5 V step? Use the exponential solution at 0, 1, 2 and 3 seconds. Show voltage and current with a synchronized history.";
  const validate=(p,q=prompt)=>simulateModel({...circuit,layout:undefined,...p},undefined,true,q);
  validate({});
  const amps={derive:{current:"(source-v)/1000"},checks:["current>=0"]};
  assert.throws(()=>validate(amps),/Incorrect RC reading/);
  validate({...amps,signals:[circuit.signals[0],{key:"current",label:"Current",unit:"A"}]});
  assert.throws(()=>validate({steps:[...circuit.steps,"extra"]}),/one step/);
  assert.throws(()=>validate({},prompt.replace("1 kOhm","2 kΩ")),/Incorrect RC/);
  validate(amps,"Compare two capacitors with leakage.");
});
test("unbound measurements and ratio claims yield computed readings on both surfaces",()=>{
  const steps=["Initial charge {v} V","Current is 99 mA.","At two seconds, a quarter of the start.","Charge is 93.4%."];
  const result=simulateModel({...circuit,layout:undefined,steps});
  assert.equal(result.views[0].steps[0],"Initial charge 0 V");
  assert.equal(result.views[0].steps[2],"Charge voltage 4.32332 V · Current 0.676676 mA");
  assert.doesNotMatch(result.summary,/quarter|99 mA|93\.4%/);
  assert.match(result.summary,/Current 0.676676 mA/);
});
test("signal labels stay stable when a provider puts caption syntax in a readout",()=>{
  const signals=cooling.signals.map((s,i)=>({...s,label:i?"Gap at {tick} min":"Temp at {tick} min"}));
  const result=simulateModel({...cooling,signals});
  assert.doesNotMatch(JSON.stringify(result),/\{tick\}/);
  assert.match(result.summary,/Temp 28.75 °C/);
  for(const view of result.views)for(const frame of view.frames){
    assert.equal(frame.find(m=>m[1]==="v-T")[7],"Temp");
    assert.equal(frame.find(m=>m[1]==="v-gap")[7],"Gap");
  }
  for(const patch of [{label:"{missing}"},{unit:"{tick}"},{label:"Gap"}]){
    assert.throws(()=>simulateModel({...cooling,signals:[{...signals[0],...patch},signals[1]]}));
  }
});

test("shape expressions follow calculated state, with immutable identities and automatic labels",()=>{
  const {views,standard}=simulateModel(cooling);
  assert.equal(standard,false);
  assert.equal(views.length,2);
  const [model]=views;
  for(const [i,frame] of model.frames.entries()){
    const gap=70/2**i;
    // Only display coordinates are rounded to hundredths of a pixel.
    assert.ok(Math.abs(frame.find(m=>m[1]==="art-core")[4]-(12+gap/2))<.00501);
    assert.equal(frame.find(m=>m[1]==="art-indicator")[3],155-gap*1.8);
    assert.equal(frame.find(m=>m[1]==="v-T")[4],"Part "+(20+gap)+" °C");
  }
  for(const shape of [
    ["text","fake",10,20,"42","#eee",14],["circle","bad","Math.random()",30,5,"#eee"],
    ["circle","bad",30,30,"gap-10","#eee"],["circle","bad","T.__proto__",0,2,"#ddd"]
  ])assert.throws(()=>simulateModel({...cooling,art:[shape]}));
  assert.throws(()=>simulateModel({...cooling,layout:"bind('T',40,40)"}),/Choose/);
});
test("art, meters and paired histories use broker samples despite guest mutations",async()=>{
  const input={...circuit,layout:"state.v=999;state.current=-1;"+circuit.layout};
  const {views,summary,standard}=simulateModel(input,await drawModel(input));
  assert.equal(standard,false);
  assert.equal(views.length,2);
  assert.match(summary,/4.75106 V/);
  assert.doesNotMatch(JSON.stringify(views),/999 V|state\.v|bind\(/);
  for(const view of views){
    assert.equal(view.frames.at(-1).find(m=>m[1]==="v-current")[4],"Current 0.248935 mA");
  }
  const [main]=views;
  const swapped=structuredClone(main);
  swapped.steps.reverse();
  assert.throws(()=>auditModel(swapped,run(input)),/captions/);
  const track=main.tracks.find(t=>t.frame===1 && t.id==="art-electron");
  assert.ok(Math.abs(track.points[3][0]-255*(1-Math.exp(-0.25)))<.01);
  assert.ok(Math.abs(main.frames[1].find(m=>m[1]==="bar-v")[4]-160*(1-Math.exp(-1)))<1e-8);
  main.frames[1].find(m=>m[1]==="v-v")[4]="Charge voltage 999 V";
  assert.throws(()=>auditModel(main,run(input)),/Incorrect computed signal/);
});

test("layout recovery never repairs failed math or admits unbound art",async()=>{
  for(const layout of ["bind('v',240,120)",circuit.layout+"drive('fake','v',3,0)",circuit.layout+"bind('v',50,60)"]){
    const p={...circuit,layout};
    const out=await drawModel(p);
    assert.throws(()=>simulateModel(p,out));
    const {standard,views}=simulateModel(p,out,true);
    assert.ok(standard);
    assert.equal(views.length,2);
    assert.ok(views[0].frames.at(-1).some(m=>m[1]==="indicator0"));
    assert.ok(views[1].frames.at(-1).some(m=>m[1]==="trace0"));
    assert.throws(()=>simulateModel({...p,checks:["v<1"]},out,true),/tick 1/);
  }
});

test("paired layout failures yield distinct meters and history, including a bad companion",()=>{
  const {views,standard}=simulateModel({...cooling,art:undefined,companionLayout:"bad()"},null,true);
  assert.equal(standard,true);
  assert.equal(views.length,2);
  assert.notDeepEqual(views[0].frames,views[1].frames);
  assert.ok(views[0].frames.at(-1).some(m=>m[1]==="indicator0" && m[2]<320));
  assert.ok(views[1].frames.at(-1).some(m=>m[1]==="trace0"));
});
test("closed form circuit response and intermediate checks match analytical values",()=>{
  const result=run(circuit);
  assert.equal(result.signals[0].values.length,13);
  result.signals[0].values.forEach((v,k)=>assert.ok(Math.abs(v-5*(1-Math.exp(-k/4)))<1e-10));
  assert.match(result.steps[1],/3.1606/);
  assert.throws(()=>run({...circuit,checks:["tick%4==0"]}),/tick 1/);
});

test("synchronous updates retain prior vector identity across cache replacements",()=>{
  const {frames}=run(cache);
  assert.deepEqual(frames.map(f=>f.lines),[[-1,-1],[0,-1],[0,1],[2,1],[2,1]]);
  assert.deepEqual(frames.map(f=>f.hits),[0,0,0,0,1]);
  assert.deepEqual(frames.map(f=>f.misses),[0,1,2,3,3]);
  assert.deepEqual(run({...cache,next:Object.fromEntries(Object.entries(cache.next).reverse())}).frames,frames);
  assert.deepEqual(frames,run(cache).frames);
});

test("new numeric models support branches, vector updates and bounded expressions",()=>{
  const model={...cache,initial:{a:[4,1,3,2],left:0},derive:{x:"a[left]",total:"sum(a)"},
    next:{a:"a[left]>a[left+1]?swap(a,left,left+1):a",left:"left+1"},
    checks:["total==10","left>=0 && left<len(a)","left==3 || a[left+1]>0","-2^2==-4","abs(sin(pi)) < 1e-9"],
    steps:["A","B","C","End value {x}"],signals:[{key:"left",label:"Index"}]};
  const result=run(model);
  assert.deepEqual(result.frames.at(-1).a,[1,3,2,4]);
  assert.equal(result.steps[3],"End value 4");
});

test("unsupported syntax, invalid references and invalid scales are rejected",()=>{
  for(const v of ["process.exit()","Math.random()","v.constructor","(1/0)","2**1000","sqrt(-1)",
    "v[0]","set(v,0,5)","1;2","0 ? fake() : 2","0 ? unknown : 2","v+".repeat(60)+"1"]){
    assert.throws(()=>run({...circuit,next:{v}}),v);
  }
  for(const patch of [{next:{missing:"1"}},{derive:{v:"1"}},{substeps:16},{checks:[]},
    {steps:["A","{bad}"]},{signals:[{key:"v",label:"V",max:1}]},{initial:{constructor:5}},
    {initial:JSON.parse('{"__proto__":1}')},{steps:Array(10).fill("x")},{result:42}]){
    assert.throws(()=>run({...circuit,...patch}));
  }
  assert.throws(()=>run({...cache,next:{lines:"set(lines,2,1)"}}),/Index/);
});
