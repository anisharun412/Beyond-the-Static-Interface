import test from "node:test";
import assert from "node:assert/strict";
import {executeModel,parseModel} from "@ls/simulation";
import {circuit,cache} from "./model-fixtures.mjs";

const run=input=>executeModel(parseModel(input));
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
