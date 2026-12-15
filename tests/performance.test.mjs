import assert from "node:assert/strict";
import test from "node:test";
import {createCatalog,regionRanges} from "@ls/catalog";
import {cinema} from "./cinema-fixture.mjs";
import {composeStage,requiresCut} from "../apps/desktop/src/stageLayout.ts";
import {compileCue,sampleCue,arrival,cameraAt,frameShot} from "@ls/choreography";
import {compose,displayStage} from "../apps/desktop/src/stageLayout.ts";

const digests="abcdefgh".split("").map(d=>d.charCodeAt(0).toString(16).repeat(32));
const catalog=await createCatalog(...digests);
const filmCatalog=await createCatalog(...digests,"a".repeat(64),"b".repeat(64),"c".repeat(64));
const film=p=>filmCatalog.resolve(filmCatalog.cinemaRef,p);
test("cinema is versioned separately and validates all art, cast, camera and route references",()=>{
  assert.deepEqual(filmCatalog.performanceRef,catalog.performanceRef);
  assert.deepEqual(filmCatalog.stageRef,catalog.stageRef);
  assert.equal(filmCatalog.resolve(catalog.stageRef,cinema),undefined);
  const item=film(cinema);
  assert.equal(regionRanges(item,"focus").filter(r=>r.id.endsWith("-lamp")).length,3);
  const invalid={path:"M0 0 L100 0 L10 90 Z",fill:"url(https://fixture.invalid)"};
  for(const layer of [invalid,{...invalid,fill:"#000",path:"M0 0 l30 0"},{circle:[2,3,4],fill:"#fff",html:"no"}])
    assert.equal(film({...cinema,scenery:[layer]}),undefined);
  for(const change of [{camera:"push"},{focus:"missing"},{camera:"track",routes:undefined},
    {rows:[["arc","arc"]]},{seconds:1},{changes:[{id:"other",layers:cinema.scenery}]},
    {routes:[{from:"arc",to:"lamp",cargo:[invalid]}]}])
    assert.equal(film({...cinema,cues:[{...cinema.cues[0],...change}]}),undefined);
});

test("cinematic tracks stay bounded, settle on arrival and cut on crossings",()=>{
  const s=film(cinema).stage;
  const [cue,,swap]=s.cues;
  for(const w of [320,820,1040,1220]){
    const board=composeStage(s,undefined,cue,w,440,40,[]);
    assert.ok(requiresCut(board,composeStage(s,undefined,swap,w,440,40,[])));
    const first=frameShot(cue,board,[0]),last=frameShot(cue,board,[1]);
    if(w>400)assert.ok(first.x>last.x);
    const close=frameShot(s.cues[1],board,[]);
    for(const p of board.points.values()){
      assert.ok((p.x-board.size/2)*close.zoom+close.x>=0 && (p.x+board.size/2)*close.zoom+close.x<=board.w);
    }
    assert.deepEqual(cameraAt(first,last,.5,true),{zoom:1,x:0,y:0});
    for(let i=0;i<=20;i++){
      const lens=cameraAt(first,last,i/20,false);
      for(const p of board.points.values()){
        const rad=board.size/2;
        assert.ok((p.x-rad)*lens.zoom+lens.x>=0 && (p.x+rad)*lens.zoom+lens.x<=board.w);
        assert.ok((p.y-rad)*lens.zoom+lens.y>=0 && (p.y+rad+40)*lens.zoom+lens.y<=board.h);
      }
    }
  }
  assert.equal(arrival(cue,"lamp",[.5],.9),0);
  assert.equal(arrival(cue,"lamp",[1],.9),1);
});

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
