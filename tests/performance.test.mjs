import assert from "node:assert/strict";
import test from "node:test";
import {createCatalog,regionRanges} from "@ls/catalog";
import {compileCue,sampleCue} from "@ls/choreography";
import {compose,displayStage} from "../apps/desktop/src/stageLayout.ts";

const digests="abcdefgh".split("").map(d=>d.charCodeAt(0).toString(16).repeat(32));
const catalog=await createCatalog(...digests);
const ids=["a","b","c","d"];
const actors=ids.map(id=>({id,label:id,parts:["core","ring"]}));
const edges=s=>s.split(" ").map(([from,to])=>({from,to}));
const cue={caption:"Split, then join",visible:ids,routes:edges("ab ac bd cd"),states:[{id:"b",activity:"active",value:"Running"}]};
const plan={title:"Build",structure:"network",actors,cues:[cue]};
const resolve=p=>catalog.resolve(catalog.performanceRef,p);

test("semantic plans retain witnessed states and old stages keep their own hash",async()=>{
  const old=await createCatalog(...digests.slice(0,7));
  assert.deepEqual(old.stageRef,catalog.stageRef);
  const item=resolve(plan);
  const hit=regionRanges(item,"focus").find(r=>r.id==="cue-0-b");
  assert.equal(item.text.slice(hit.start,hit.end),"b · Running");
  for(const change of [{visible:["a","a"]},{seconds:4},{states:[{id:"z",value:"x"}]},
    {routes:[{from:"a",to:"b",group:1},{from:"a",to:"c"}]},
    {states:[...cue.states,...cue.states]},{routes:edges("ab ab")}]){
    assert.equal(resolve({...plan,cues:[{...cue,...change}]}),undefined);
  }
  assert.equal(resolve({...plan,actors:[{...actors[0],html:"<script/>"},...actors.slice(1)]}),undefined);
});

test("branches run together, dependent steps wait, groups override the default and feedback loops terminate",()=>{
  const current=resolve(plan).stage.cues[0];
  const compiled=compileCue(current);
  const [a,b,c,d]=compiled.traces;
  assert.deepEqual(a,b);
  assert.deepEqual(c,d);
  assert.ok(c.start>=a.start+a.duration);
  assert.deepEqual(sampleCue(compiled,0,true).transfers,[1,1,1,1]);
  const during=sampleCue(compiled,(a.start+a.duration*.5)/compiled.duration,false).transfers;
  assert.deepEqual(during,[.5,.5,0,0]);
  const loop=edges("ab bc cd da");
  assert.equal(new Set(compileCue({...current,routes:loop}).traces.map(t=>t.start)).size,4);
  assert.equal(new Set(compileCue({...current,routes:loop.map(r=>({...r,group:1}))}).traces.map(t=>t.start)).size,1);
});

test("closed processes render as rings without rewriting history or inventing links",()=>{
  const process=resolve({...plan,structure:"process",cues:edges("ac cb bd da").map(route=>({
    caption:"Move",visible:ids,routes:[route]
  }))}).stage;
  const saved=structuredClone(process);
  const ring=displayStage(process);
  assert.equal(ring.structure,"cycle");
  assert.ok(ring.cues.every(c=>c.rows.flat().join("")==="acbd"));
  assert.deepEqual(process,saved);
  assert.equal(displayStage({...process,cues:process.cues.slice(0,-1)}).structure,"process");
  assert.equal(displayStage({...process,cues:[...process.cues,{...process.cues[0],routes:edges("ad")}]}).structure,"process");
  assert.equal(displayStage({...process,cues:[...process.cues,{caption:"Detail",rows:[["c"]]}]}).structure,"process");
});

test("loops use actual route order and reserve readable label space for every cast size",()=>{
  const base=resolve(plan).stage.cues[0];
  const loop={...base,structure:"cycle",routes:edges("ac cb bd da")};
  const board=compose(loop,980,370,52);
  assert.deepEqual([...board.points.keys()],["a","c","b","d"]);
  assert.equal(board.h,370);
  for(let n=3;n<=24;n++)for(const width of [310,980]){
    const rows=[Array.from({length:n},(_,i)=>"n"+i)];
    const result=compose({...loop,rows,routes:[]},width,380,58);
    const points=[...result.points.values()];
    assert.ok(Number.isFinite(result.w+result.h));
    for(const [i,p] of points.entries())for(const q of points.slice(i+1)){
      assert.ok(Math.abs(p.x-q.x)>=result.cell-1 || Math.abs(p.y-q.y)>=result.size+66);
    }
  }
});

test("the same cast gets topology-specific positions with disjoint label slots",()=>{
  const base=resolve(plan).stage.cues[0];
  for(const [w,h] of [[960,540],[310,400]]){
    const layouts=[["cycle","ab bc cd da"],["network","ab ac bd cd"],["process","ab bc cd"]]
      .map(([structure,e])=>compose({...base,structure,routes:edges(e)},w,h,58));
    assert.equal(new Set(layouts.map(l=>JSON.stringify([...l.points]))).size,3);
    for(const l of layouts){
      const points=[...l.points.values()];
      for(const [i,p] of points.entries())for(const q of points.slice(i+1)){
        assert.ok(Math.abs(p.x-q.x)>=Math.max(l.size,Math.min(l.cell-8,164)) ||
          Math.abs(p.y-q.y)>=l.size+61);
      }
    }
  }
});
