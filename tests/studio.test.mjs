import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {SceneController} from "@ls/scene-controller";
import {drawingIssue,reviewArtwork} from "../services/scene-controller/src/drawing-review.ts";
import {emptyScene} from "@ls/core";
import {batch,fixture} from "./scene-fixture.mjs";
import {checkStudio,prepareStudio,createCatalog,regionRanges} from "@ls/catalog";
import {sampleDrawing,sampleMotion} from "@ls/choreography";
import {drawFrames} from "../services/agent-runtime/src/author.ts";
import {committedDrawingAnswer,limitBeatRepairs} from "../services/scene-controller/windows-turn.mjs";
import {chatCompletions} from "../services/scene-controller/chat-completions.mjs";

const catalog=await createCatalog(...Array.from({length:14},(_,i)=>i.toString(16).repeat(64)));
const content={title:"Probe",background:"#102030",steps:["Check","Advance"],
  draw:"circle('head',30+90*i,92,8,i?'#fff':'#000');motion('head',t=>[0,-16*Math.sin(t*Math.PI),360*t]);"};
const beat={version:1,beatNo:1,baseRev:0,ops:[{type:"create",alias:"demo",content:{type:"author_scene",...content}}]};
const drawing=await drawFrames(content.draw,2);
const plan={title:content.title,background:content.background,steps:content.steps,...drawing};

test("0.23.3 Studio remains replayable after finish registration without relabelling old events",()=>{
  const legacy={...catalog.studioRef,version:1,hash:"c475b686a1a318d329521e8402471979ca880b761996960ddd633d06e06539ed"};
  assert.equal(catalog.studioRef.version,3);
  const v2={...legacy,version:2,hash:"8e10f062d95e85aeb831db620c3ccde016b8b6ac122a1733a5b4666e43cd16a6"};
  assert.deepEqual(catalog.resolve(v2,{...plan,finish:"flat"}).stage.studio,{...plan,finish:"flat"});
  assert.equal(catalog.resolve(v2,{...plan,semantic:null}),undefined);
  assert.deepEqual(catalog.resolve(legacy,plan).stage.studio,plan);
  assert.equal(catalog.resolve({...legacy,hash:"1".repeat(64)},plan),undefined);
  assert.equal(catalog.resolve({...legacy,version:2},plan),undefined);
  assert.equal(catalog.resolve(legacy,{...plan,finish:"alloy"}),undefined);
  assert.equal(catalog.resolve(catalog.studioRef,{...plan,finish:"section"}).stage.studio.finish,"section");
});

test("the 293 paired research mutations reject both exchanges and duplicate ids",()=>{
  for(const [file,count] of [["studio-live",253],["rotor-live",40]]){
    const scene=JSON.parse(readFileSync(new URL("../Research-Article/evidence/"+file+".json",import.meta.url)));
    assert.ok(checkStudio(scene).data);
    let tested=0;
    for(const [i,frame] of scene.frames.entries()){
      if(!i)continue;
      const labels=frame.filter(m=>m[0]==="text" && scene.frames[i-1].some(p=>p[1]===m[1] && p[4]===m[4]));
      for(const [j,a] of labels.entries())for(const b of labels.slice(j+1)){
        if(a[4]===b[4])continue;
        const copy=structuredClone(scene);
        copy.frames[i][frame.indexOf(a)][1]=b[1];
        assert.match(checkStudio(copy).error,/unique ids/);
        copy.frames[i][frame.indexOf(b)][1]=a[1];
        assert.match(checkStudio(copy).error,/exchanged/);
        tested++;
      }
    }
    assert.equal(tested,count);
  }
});

test("rotations, gaps and follow-up edits cannot silently reassign label ids",async()=>{
  const labels=(a,b,c)=>[a,b,c].map((s,j)=>["text","id"+j,100+j*130,70,s,"#fff",12]);
  const original=labels("A","B","C");
  const scene={title:"Pins",background:"#123",steps:["First","Next"],frames:[original,[...original].reverse()]};
  assert.ok(checkStudio(scene).data);
  assert.ok(checkStudio({...scene,frames:[original,labels("A1","B1","C1")]}).data);
  assert.match(checkStudio({...scene,frames:[original,labels("B","C","A")]}).error,/exchanged/);
  assert.match(checkStudio({...scene,steps:["1","2","3"],frames:[original,[original[2]],labels("B","A","C")]}).error,/exchanged/);
  const {host,writer}=fixture();
  const controller=new SceneController(emptyScene("s"),host,writer,catalog);
  const receipt=await controller.submit(batch([{type:"spawn",ref:"a",component:catalog.studioRef,props:scene}]));
  const swapped=labels("B","A","C");
  const props={...scene,frames:[swapped,[...swapped].reverse()]};
  assert.ok(checkStudio(props).data);
  await assert.rejects(controller.submit(batch([{type:"update",id:receipt.refMap.a,props}],2,1)),/E2003/);
  assert.equal(controller.snapshot().rev,1);
});

test("readouts can trade values and a member can move relative to its parent",async()=>{
  const out=await drawFrames("readout('left',100,90,'Left',i,'#fff');readout('right',280,90,'Right',1-i,'#fff');groupMotion(['left','right'],190,90,t=>[0,20*t]);motion('right',t=>[t*5,0]);",2);
  const scene={...plan,...out};
  assert.ok(checkStudio(scene).data);
  assert.equal(drawingIssue(scene),undefined);
  const bad=structuredClone(scene);
  bad.frames[1][0][7]="Wrong";
  assert.ok(checkStudio(bad).error);
  const absent=structuredClone(scene);
  absent.tracks[0].members.push("ghost");
  assert.ok(checkStudio(absent).error);
});

test("sampled motion rejects clipped groups and labels crossing between safe endpoints",async()=>{
  const moving=await drawFrames("circle('a',120,100+i,8,'#fff');circle('b',170,100,8,'#fff');groupMotion(['a','b'],145,100,t=>[0,-150*Math.sin(t*Math.PI)])",2);
  assert.match(drawingIssue({...plan,...moving}),/outside/);
  const labels=await drawFrames("text('a',120+200*i,100,'Sensor A','#fff');text('b',320-200*i,100,'Sensor B','#fff')",2);
  const {tracks,...withoutTracks}=plan;
  assert.match(drawingIssue({...withoutTracks,...labels}),/collide/);
});

test("linked drawings get one atomic revision range and two focused players",async()=>{
  const {host,writer}=fixture();
  const admit=host.admit.bind(host);
  const display={epoch:"main",w:1440,h:900,boxW:620,boxH:140,bottom:24,generation:4,reducedMotion:false};
  host.admit=request=>({...admit(request),view:{display,sourceFrame:0,rendered:[]}});
  const commit=writer.commit.bind(writer);
  let presentation;
  writer.commit=write=>{presentation=write.gate.plan;return commit(write)};
  const controller=new SceneController(emptyScene("s"),host,writer,catalog);
  const second={...beat.ops[0],alias:"scope",cause:"@demo"};
  const paired={...beat,ops:[beat.ops[0],second]};
  const submit=limitBeatRepairs(async b=>controller.submit(batch(b.ops.map(({alias,content,cause})=>{
    const {type,...props}=content;
    return {type:"spawn",component:catalog.studioRef,ref:alias,props,...(cause && {cause:{ref:"demo"}})};
  }))));
  assert.ok((await submit(paired,[drawing,null])).error);
  assert.equal(controller.snapshot().rev,0);
  assert.equal((await submit(paired,[drawing,drawing])).rev,2);
  assert.equal(writer.ranges.length,1);
  assert.equal(presentation.tracks.filter(t=>t.item?.band==="focus").length,2);
});

test("plotted curves fit the path budget and both repair hints reach the agent",async()=>{
  const graph=await drawFrames("plot('wave',t=>[30+420*t,120-70*Math.cos(t*2*Math.PI+i)],'#ffc',2)",2);
  assert.equal(graph.frames[0][0][2].split("L").length,33);
  assert.ok(checkStudio({title:"Graph",background:"#123",steps:plan.steps,...graph}).data);
  await assert.rejects(drawFrames("plot('offscreen',t=>[40,241],'#fff')",2));
  const curve=await drawFrames("let d='M0 1';for(let x=1;x<=40;x++)d+=' L'+x+' '+(120+Math.sin(x+i)*70);path('signal',d,'#fff',2);",2);
  assert.ok(checkStudio({title:"Scope",background:"#123",steps:plan.steps,...curve}).data);
  const compact=await drawFrames("path('curve','M1e-12 30L20.123456-10.2','#fff',2)",2);
  assert.equal(compact.frames[0][0][2],"M0 30L20.123 -10.2");
  const submit=limitBeatRepairs(async()=>assert.fail("invalid curve committed"));
  const paired={...beat,ops:[beat.ops[0],{...beat.ops[0],alias:"scope",cause:"@demo"}]};
  curve.frames[0][0][2]="M0 0"+"L1 2".repeat(190);
  const result=await submit(paired,[{failure:"size"},curve]);
  assert.match(result.error,/Drawing 1:.*16 KiB.*Drawing 2:.*signal.*720 characters/);
});

test("failed follow-up can recover only the exact first committed drawings",async()=>{
  const handoff={turn:"t",revision:0},receipt={revision:1,beatNo:1,nodeId:"n",refMap:{demo:"n"}};
  const submit=limitBeatRepairs(async accepted=>{
    const recover=(r=receipt,h=handoff)=>committedDrawingAnswer(h,accepted,r);
    assert.match(recover().text,/Check\n\nAdvance.*\n\nThe provider follow-up failed/);
    assert.equal(recover({...receipt,error:"refused"}),undefined);
    assert.equal(recover({...receipt,nodeId:"other"}),undefined);
    assert.equal(recover({...receipt,revision:2}),undefined);
    assert.equal(recover(receipt,{...handoff,continuation:{}}),undefined);
    assert.equal(committedDrawingAnswer(handoff,beat,receipt),undefined);
    return receipt;
  });
  assert.deepEqual(await submit(beat,[drawing]),receipt);
});

test("guest artwork is repeatable and only verified snapshots reach the journal",async()=>{
  const original=structuredClone(beat);
  assert.deepEqual(await drawFrames(content.draw,2),drawing);
  const submit=limitBeatRepairs(async b=>{
    assert.deepEqual(b.ops[0].content,{type:"spawn_studio",...plan});
    return {revision:1};
  });
  assert.deepEqual(await submit(beat,[drawing]),{revision:1});
  assert.deepEqual(beat,original);
  const resolved=catalog.resolve(catalog.studioRef,plan);
  const region=regionRanges(resolved,"focus").find(r=>r.id==="cue-1-head");
  assert.equal(resolved.text.slice(region.start,region.end),"Step 2 · head · Advance");
  assert.equal(catalog.resolve({...catalog.studioRef,hash:"0".repeat(64)},plan),undefined);
  assert.deepEqual(sampleMotion(plan.tracks[0].points,.5),[0,-16,180,1,1]);
  const [start,end]=plan.frames;
  assert.deepEqual(sampleDrawing(start,end,.5)[0].mark,["circle","head",75,92,8,"#808080"]);
  assert.deepEqual(sampleDrawing(start,end,1)[0].mark,end[0]);
  const curve=d=>[["path","wave",d,"#090",2]];
  const paths=sampleDrawing(curve("M10 20Q30 40 50 60"),curve("M10 20 Q30 80 50 60"),.5);
  assert.equal(paths[0].mark[2],"M 10 20 Q 30 60 50 60");
  assert.equal(sampleDrawing(curve("M10 20L30 30"),curve("M10 20Q30 40 50 60"),.5).length,2);
});

test("failed programs, forged motion and invalid paint cannot bypass the repair limit",async()=>{
  await assert.rejects(drawFrames("fetch('invalid')",2),/evaluation/);
  await assert.rejects(drawFrames("while(true){}",2),/evaluation/);
  await assert.rejects(drawFrames("circle('x',1,1,1,'#fff')",999),/Invalid/);
  const submit=limitBeatRepairs(async()=>assert.fail("invalid drawing reached host"));
  assert.match((await submit(beat)).error,/Drawing failed/);
  const forged=structuredClone(drawing);
  forged.tracks[0].id="missing";
  assert.match((await submit(beat,[forged])).error,/existing mark/);
  forged.frames[1][0][5]="url(external)";
  assert.match((await submit(beat,[forged])).error,/limit reached/);
  assert.match((await submit(beat,[drawing])).error,/limit reached/);
  for(const mark of [["path","a","M1 2 <style>","#fff",1],["circle","head",1,1,80,"#fff"],
    ["circle","head",20,20,10,"#fff"],["text","head",12,12,"Hi","#fff",10]]){
    assert.ok(checkStudio({...plan,frames:[[...plan.frames[0],mark],plan.frames[1]]}).error);
  }
});

test("repair moves a free label off data but leaves panel labels and input unchanged",()=>{
  const labels=[["rect","panel",100,100,100,42,"#fff",2],["text","value",150,120,"count","#000",13],
    ["rect","bit",304,108,8,8,"#fff",0],["text","caption",290,110,"Data","#eee",12]];
  const raw={...plan,frames:plan.frames.map(f=>[...f,...labels])};
  const repaired=prepareStudio(raw).data;
  assert.deepEqual(repaired.frames[0][2],labels[1]);
  assert.notDeepEqual(repaired.frames[0][4],labels[3]);
  assert.equal(labels[3][3],110);
  const edge={...plan,frames:plan.frames.map(f=>[...f,["text","end",476,230,"Done","#fff",14]])};
  assert.ok(checkStudio(edge).error);
  assert.ok(prepareStudio(edge).data.frames[0][1][2]<476);
  assert.equal(edge.frames[0][1][2],476);
  edge.frames[0][1][4]="A label much too far outside";
  assert.ok(prepareStudio(edge).error);
});

test("repair can separate nearby free labels without moving tracked labels or changing their contents",()=>{
  const raw={...plan,frames:plan.frames.map(f=>[...f,["text","addr",210,60,"Address","#fff",14],
    ["text","offset",214,61,"Offset","#fff",14]])};
  assert.match(checkStudio(raw).error,/overlapping/);
  const fixed=reviewArtwork(raw).data;
  assert.equal(drawingIssue(fixed),undefined);
  assert.equal(fixed.frames[0][2][4],"Offset");
  assert.equal(raw.frames[0][2][3],61);
  const locked={...raw,tracks:["addr","offset"].map(id=>({...plan.tracks[0],frame:0,id}))};
  assert.ok(reviewArtwork(locked).error);
  assert.ok(reviewArtwork({...raw,frames:"bad input"}).error);
});

test("stack values with a baseline offset stay inside their own block",()=>{
  const stack={...plan,frames:plan.frames.map(f=>[...f,["rect","it0",116,166,98,24,"#4fc3f7",6],
    ["text","tv0",165,184,"2","#0c141a",18]])};
  const fixed=prepareStudio(stack).data;
  for(const frame of fixed.frames){
    const value=frame.at(-1);
    assert.equal(value[2],165);
    assert.ok(value[3]-9>166 && value[3]+9<190);
  }
  assert.equal(stack.frames[0].at(-1)[3],184);
  assert.deepEqual(prepareStudio(fixed).data,fixed);
});

test("DeepSeek direct drawing completes only on the matching commit",async()=>{
  let input=content;
  const send=chatCompletions("https://example.test","fixture","deepseek-v4",async(_,opts)=>{
    assert.ok(JSON.parse(opts.body).tools.some(t=>t.function.name==="author_scene"));
    return Response.json({choices:[{finish_reason:"tool_calls",message:{tool_calls:[
      {id:"draw",type:"function",function:{name:"author_scene",arguments:JSON.stringify(input)}}
    ]}}]});
  },0);
  const request={messages:[{role:"user",content:"Explain a probe"}],tools:[{name:"mcp__scene__submit_beat"}]};
  const call=async()=>(await (await send(request)).json()).content[0].input;
  const op=await call();
  assert.deepEqual(op.ops[0].content,beat.ops[0].content);
  assert.equal(send.completeBeat(op,{error:"bad frame"}),undefined);
  assert.equal(send.completeBeat(await call(),{beatNo:1,revision:1,nodeId:"drawing"}),"Check Advance");
  input={...content,companion:{...content,title:"Reading",steps:["Low","High"]}};
  const pair=await call();
  assert.equal(pair.ops[1].cause,"@film");
  const receipt={beatNo:1,revision:2,nodeId:"drawing",refMap:{film:"drawing",effect:"meter"}};
  assert.equal(send.completeBeat(pair,{...receipt,revision:1}),undefined);
  assert.equal(send.completeBeat(await call(),{...receipt,refMap:{film:"drawing",effect:"drawing"}}),undefined);
  assert.equal(send.completeBeat(await call(),receipt),"Check Low Advance High");
});

test("trace validates inputs and computes duplicates, misses and negative arrays",()=>{
  const run=program=>catalog.resolve(catalog.traceRef,{title:"Trace",program})?.stage.trace.frames.at(-1);
  assert.deepEqual(run({kind:"two_sum",values:[3,3],target:6}).match,[0,1]);
  assert.equal(run({kind:"binary_search",values:[4,1],target:1}),undefined);
  assert.equal(run({kind:"binary_search",values:[1,3],target:2}).line,7);
  assert.deepEqual(run({kind:"max_subarray",values:[-4,-2,-3]}).match,[1]);
});
