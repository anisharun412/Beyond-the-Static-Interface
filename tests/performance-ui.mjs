// Offline, human-authored reference plans. No provider or user profile.
import assert from "node:assert/strict";
import {build} from "esbuild";
import {chromium} from "playwright-core";
import {drawFrames,drawModel,drawSimulation} from "../services/agent-runtime/src/author.ts";
import {simulateModel} from "../services/scene-controller/src/simulation/model.ts";
import {cache,cooling,circuit as rcModel} from "./model-fixtures.mjs";
import {layouts} from "./bound-layouts.mjs";
import {simulate} from "../services/scene-controller/src/simulation/index.ts";
import {mkdir,writeFile,readFile} from "node:fs/promises";
import {createCatalog,prepareStudio,auditContrast} from "@ls/catalog";

import {cinema} from "./cinema-fixture.mjs";
const catalog=await createCatalog(..."abcdefghijklmn".split("").map(c=>c.charCodeAt(0).toString(16).repeat(32)));
import {circuit} from "../apps/desktop/src/circuitSample.ts";
const loop={title:"From ocean to atmosphere and back",structure:"cycle",
  actors:[["o","Ocean","@water"],["v","Vapor","@sun"],["c","Cloud","@cloud"],["r","Rain","@rain"]]
    .map(([id,label,glyph])=>({id,label,glyph})),
  cues:[{caption:"Water evaporates, condenses, falls and collects.",visible:["o","v","c","r"],
    routes:["ov","vc","cr","ro"].map(([from,to])=>({from,to}))}]};
const bundle=await build({stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
  import {createRoot} from "react-dom/client";
  import {LiveStage} from "./apps/desktop/src/LiveStage";
  import {reviewFrame} from "./apps/desktop/src/reviewFrame";
  import {readHit} from "./apps/desktop/src/proseInput";
  window.reviewFrame=reviewFrame;
  for(const type of ["pointerdown","keydown"])
    document.addEventListener(type,e=>{
      window.lastHit=readHit("example",document.querySelector("main"),e.target,type==="keydown"?"keyboard":"pointer");
    },true);
  const root=createRoot(document.querySelector("main"));
  window.loadStage=(stage,key)=>root.render(<LiveStage key={key} stage={stage} interactive storageKey={key}/>);
`},jsx:"automatic",bundle:true,write:false,outdir:"out",define:{"process.env.NODE_ENV":'"production"'}});
const browser=await chromium.launch({channel:"msedge",headless:true});
const output="target/performance";
await mkdir(output,{recursive:true});
try{
  const page=await browser.newPage({viewport:{width:1040,height:630}});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on("pageerror",e=>{errors.push(e.message);console.error(e.message);});
  await page.route("https://fixture.invalid/**",r=>r.fulfill({contentType:"text/html",body:'<style>body{margin:0}main{height:100vh}button{padding:0;border:0}</style><div class="workspace" data-surface="scene"><main></main></div>'}));
  await page.goto("https://fixture.invalid/");
  for(const f of bundle.outputFiles){
    if(f.path.endsWith(".css"))await page.addStyleTag({content:f.text});
    else await page.addScriptTag({content:f.text});
  }
  for(const [name,plan] of [["cycle",loop],["circuit",circuit],["cinema",cinema]]){
    const {stage}=catalog.resolve(plan===cinema?catalog.cinemaRef:catalog.performanceRef,plan);
    const image=await page.evaluate(stage=>window.reviewFrame({width:1040,height:630,
      objects:[{op:1,band:"focus",rect:{x:0,y:0,w:1040,h:630},stage}]}),stage);
    assert.match(image,/^data:image\/png;base64,iVBOR/);
    assert.ok(image.length<=524288,"Review must fit the private frame budget");
    const pixels=Buffer.from(image.split(",")[1],"base64");
    assert.equal(pixels.readUInt32BE(16),1040);
    assert.equal(pixels.readUInt32BE(20),630);
    await writeFile(output+"/review-"+name+".png",pixels);
  }
  const show=async(plan,key)=>{
    const {stage}=catalog.resolve(catalog.performanceRef,plan);
    await page.evaluate(([s,k])=>window.loadStage(s,k),[stage,key]);
    await page.locator(".stage-title").getByText(plan.title).waitFor();
  };
  const report=[];
  const inspect=async name=>{
    const metrics=await page.evaluate(()=>{
      const board=document.querySelector(".stage-board").getBoundingClientRect();
      for(const graphic of document.querySelectorAll("[data-symbol]")){
        const g=graphic.getBoundingClientRect(),r=graphic.closest("button").getBoundingClientRect();
        if(g.left<r.left-1||g.right>r.right+1||g.top<r.top-1||g.bottom>r.bottom+1)
          throw Error("Illustration escaped its own target");
      }
      const boxes=[...document.querySelectorAll(".stage-actor,.actor-name,.route-label")].filter(el=>getComputedStyle(el).visibility!=="hidden").map(el=>el.getBoundingClientRect());
      const outside=boxes.filter(r=>r.left<board.left-.5||r.right>board.right+.5||r.top<board.top-.5||r.bottom>board.bottom+.5);
      const overlap=boxes.filter((r,i)=>boxes.slice(i+1).some(s=>s.left<r.right-.5 && r.left<s.right-.5 && s.top<r.bottom-.5 && r.top<s.bottom-.5));
      return {outside:outside.length,overlap:overlap.length,targets:document.querySelectorAll(".stage-actor").length};
    });
    await page.screenshot({path:output+"/"+name+".png"});
    if(name==="parallel" || name==="failure"){
      assert.ok(await page.locator(".stage-area").evaluate(el=>el.scrollHeight<=el.clientHeight+1 &&
        el.scrollWidth<=el.clientWidth+1),"All lamps must fit without scrolling");
    }
    report.push({name,...metrics});
    assert.equal(metrics.outside+metrics.overlap,0,name);
  };
  await show(circuit,"circuit");
  await page.waitForFunction(()=>document.querySelectorAll(".courier").length===4);
  await page.locator('[data-region="cue-0-d"]').click();
  await page.locator('[data-running="false"]').waitFor();
  await inspect("parallel");
  const stopped=await page.locator(".courier").first().getAttribute("transform");
  await page.locator(".stage-play").click();
  await page.waitForFunction(t=>document.querySelector(".courier")?.getAttribute("transform")!==t,stopped);
  await page.getByRole("button",{name:"Cue 2"}).click();
  await page.getByRole("button",{name:"Parallel B · Lit"}).waitFor();
  assert.equal(await page.locator('[data-activity="blocked"]').count(),2);
  await inspect("failure");
  // Simulate the empty first-frame checkpoint produced when chat hands
  // off to the scene and the player is immediately remounted.
  await page.evaluate(()=>localStorage.setItem("moving-cycle",JSON.stringify({index:0,progress:0})));
  await show(loop,"moving-cycle");
  await page.waitForFunction(()=>document.querySelector(".courier"));
  assert.equal(await page.locator(".live-stage").getAttribute("data-running"),"true");
  assert.equal(await page.getByRole("button",{name:"Cloud",exact:true}).evaluate(el=>getComputedStyle(el).opacity),"1");
  await page.getByRole("button",{name:"Cloud",exact:true}).click();
  await page.locator('[data-running="false"]').waitFor();
  const vapor=page.locator('[data-symbol="vapor"] path').first();
  const pausedMark=await vapor.getAttribute("transform");
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await vapor.getAttribute("transform"),pausedMark);
  await page.locator(".stage-play").click();
  await page.waitForFunction(mark=>document.querySelector('[data-symbol="vapor"] path').getAttribute("transform")!==mark,pausedMark);
  await page.emulateMedia({reducedMotion:"reduce"});
  await show(loop,"cycle");
  assert.equal(await page.locator(".live-stage").getAttribute("data-look"),"watershed");
  assert.equal(await page.locator("[data-symbol]").count(),4);
  await inspect("cycle");
  const solarCast=[{id:"s",label:"Sun",glyph:"@sun"},...loop.actors.map(actor=>
    actor.id==="v"?{...actor,glyph:"@vapor"}:actor)];
  const solarLoop={...loop,actors:solarCast,cues:["so","ov","vc","cr","ro"].map(([from,to])=>({
    visible:solarCast.map(a=>a.id),caption:"Energy enters a closed material loop.",routes:[{from,to}],
    states:[{id:from,value:"Active",activity:"active"}]
  }))};
  await show(solarLoop,"sunlight");
  await page.getByRole("button",{name:/Sun · Active/}).waitFor();
  assert.equal(await page.locator('[data-decoration="sun"]').count(),0);
  assert.equal(await page.locator('[data-symbol="sun"]').count(),1);
  const altitude=role=>page.locator('[data-symbol="'+role+'"]').evaluate(el=>el.getBoundingClientRect().y);
  assert.ok(await altitude("cloud")<await altitude("water"));
  await inspect("sunlight");
  await show(loop,"cycle");
  await page.locator('[data-decoration="sun"]').waitFor();
  await page.setViewportSize({width:380,height:620});
  await page.waitForFunction(()=>document.querySelector(".stage-board").offsetWidth<900);
  await inspect("narrow");
  const center=label=>page.getByRole("button",{name:label,exact:true}).evaluate(el=>el.getBoundingClientRect().y);
  assert.ok(await center("Ocean")>await center("Cloud"));
  const sameHint=structuredClone(loop);
  Object.assign(sameHint.actors[1],{label:"Air",glyph:"@cloud"});
  await show(sameHint,"duplicate-hint");
  assert.equal(await page.getByRole("button",{name:"Air",exact:true}).locator('[data-symbol="air"]').count(),1);
  assert.equal(await page.locator('[data-symbol="cloud"]').count(),1);
  await show(circuit,"circuit");
  await page.locator('[data-cue="1"][data-running="false"]').waitFor();
  await inspect("restored");
  assert.equal(await page.locator(".live-stage").getAttribute("data-look"),"signal");
  await page.setViewportSize({width:960,height:550});
  for(const [name,title,structure,labels] of [["grove","Carbon cycle","cycle",["Air","Plants","Soil"]],
    ["orbit","Light reflected by the Moon","process",["Sun","Moon","Earth"]],
    ["folio","A parcel's journey","process",["Warehouse","Delivery","Customer"]]]){
    const cast=["a","b","c"].map((id,i)=>({id,label:labels[i]}));
    await show({title,structure,actors:cast,cues:[{caption:"Follow the path.",visible:["a","b","c"],
      routes:(structure==="cycle"?["ab","bc","ca"]:["ab","bc"]).map(([from,to])=>({from,to}))}]},name);
    assert.equal(await page.locator(".live-stage").getAttribute("data-look"),name);
    await inspect(name);
  }
  const {stage}=catalog.resolve(catalog.cinemaRef,cinema);
  await page.setViewportSize({width:1040,height:630});
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.evaluate(s=>window.loadStage(s,"film"),stage);
  const world=page.locator(".stage-world");
  await page.locator("[data-cargo]").waitFor();
  assert.ok(await page.locator("[data-cargo] circle").evaluate(el=>el.getBoundingClientRect().width>=20));
  const lens=()=>world.evaluate(el=>el.style.transform);
  const start=await lens();
  await page.waitForFunction(t=>document.querySelector(".stage-world").style.transform!==t,start);
  // A tracking camera keeps moving the actor's bounding box. A locator click
  // may wait for stability until React has reused the button in cue two.
  const spark=await page.locator('[data-region="cue-0-arc"]').boundingBox();
  await page.mouse.click(spark.x+spark.width/2,spark.y+spark.height/2);
  const actorHit=await page.evaluate(()=>window.lastHit);
  assert.equal(actorHit.regionId,"cue-0-arc");
  assert.ok(actorHit.cueProgress>0 && actorHit.cueProgress<1);
  assert.equal(await page.locator(".live-stage").getAttribute("data-running"),"false");
  const held=await lens();
  await page.waitForTimeout(160);
  assert.equal(await lens(),held);
  await inspect("film-transfer");
  await page.locator(".stage-play").click();
  await page.locator('[data-camera="push"]').waitFor();
  assert.equal(await page.locator('[data-region="cue-1-lamp"] circle').evaluate(el=>getComputedStyle(el).fill),"rgb(255, 239, 176)");
  await page.locator(".cue-list button").nth(1).click();
  await inspect("film-push");
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.locator(".cue-list button").last().click();
  assert.equal(await page.locator("[data-cargo]").count(),0);
  assert.ok((await lens()).endsWith("scale(1)"));
  await page.setViewportSize({width:340,height:500});
  await page.waitForFunction(()=>document.querySelector(".stage-board").offsetWidth<400);
  await inspect("film-narrow");
  await page.setViewportSize({width:1040,height:630});
  const trace=catalog.resolve(catalog.traceRef,{title:"Two Sum",program:{kind:"two_sum",values:[3,2,4],target:6}}).stage;
  await page.evaluate(s=>window.loadStage(s,"trace"),trace);
  await page.locator('[data-look="trace"]').waitFor();
  await page.locator('.cue-list button').last().click();
  assert.equal(await page.locator('.execution-view [data-match="true"]').count(),2);
  assert.equal(await page.locator('.source-lines button').getAttribute("data-region"),"cue-5-line5");
  await page.screenshot({path:output+"/trace.png"});
  const props={title:"Sliding window",background:"#13233a",steps:["Start at index zero","Advance by two positions"],
    ...await drawFrames("for(let j=0;j<4;j++){text('cell'+j,120+80*j,120,j+1,'#122333',22)} motion('cell1',t=>[0,-18*Math.sin(t*Math.PI)]); rect('cursor',92+160*i,148,56,5,'#2dd4bf',2)",2)};
  const studio=catalog.resolve(catalog.studioRef,props).stage;
  await page.evaluate(s=>window.loadStage(s,"studio"),studio);
  await page.locator('[data-look="studio"]').waitFor();
  await page.locator('.cue-list button').last().click();
  const cursor=page.locator('[data-region="cue-1-cursor"]');
  assert.equal(await cursor.locator("rect").getAttribute("x"),"252");
  const paint=await page.locator('[data-region="cue-1-cell1"] text').getAttribute("fill");
  assert.ok(auditContrast(paint,props.background)>=4.5);
  await cursor.focus();
  await page.keyboard.press("Enter");
  assert.equal(await page.locator(".live-stage").getAttribute("data-running"),"false");
  const keyboardHit=await page.evaluate(()=>window.lastHit);
  assert.equal(keyboardHit.regionId,"cue-1-cursor");
  assert.deepEqual(keyboardHit.studioSample,{index:1,progress:1,entrance:1});
  const review=await page.evaluate(stage=>window.reviewFrame({width:1040,height:630,
    objects:[{op:1,band:"focus",rect:{x:0,y:0,w:1040,h:630},stage}]}),studio);
  assert.match(review,/^data:image\/png;base64,iVBOR/);
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.locator(".stage-play").click();
  await page.waitForFunction(()=>Number(document.querySelector('[data-region="cue-0-cell1"]')?.getAttribute("opacity"))>.5);
  // Locator.click waits for a stationary element. Hit the moving mark at
  // its witnessed position before it settles or the next cue starts.
  const box=await page.locator('[data-region="cue-0-cell1"]').boundingBox();
  await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
  const hit=await page.evaluate(()=>window.lastHit);
  assert.equal(hit.regionId,"cue-0-cell1");
  assert.equal(hit.studioSample.index,0);
  assert.ok(hit.studioSample.progress>0 && hit.studioSample.progress<1);
  assert.equal(await page.locator(".live-stage").getAttribute("data-cue"),"0");
  assert.equal(await page.locator(".live-stage").getAttribute("data-running"),"false");
  const transform=()=>page.locator('[data-region="cue-0-cell1"]').evaluate(el=>el.style.transform);
  const frozen=await transform();
  assert.match(frozen,/translate\(0px, -[\d.]+px\)/);
  await page.waitForTimeout(120);
  assert.equal(await transform(),frozen);
  const coupled={...props,...await drawFrames("rect('body',80,80,90,60,'#38b');circle('hub',120,110,12,'#fff');groupMotion(['body','hub'],120,110,t=>[50*t,0,20*t]);motion('hub',t=>[0,-10*t]);",2)};
  await page.evaluate(s=>window.loadStage(s,"group-motion"),catalog.resolve(catalog.studioRef,coupled).stage);
  await page.locator('[data-region="cue-0-body"]').waitFor({state:"attached"});
  await page.locator(".cue-list button").last().click();
  const transforms=await page.locator('.authored-view [data-region]').evaluateAll(ns=>ns.map(n=>[n.parentNode.getAttribute("transform"),n.style.transform]));
  assert.equal(transforms[0][0],transforms[1][0]);
  assert.match(transforms[0][0],/rotate\(20\)/);
  assert.match(transforms[1][1],/-10px/);
    const annotated={title:"Slots",steps:props.steps,background:props.background,
      ...await drawFrames("text('slot',210,100,'Slot','#fff');line('pointer',80,100,260+i*30,100,'#fa0');",2)};
    await page.evaluate(s=>window.loadStage(s,"pointer-label"),catalog.resolve(catalog.studioRef,annotated).stage);
    const slot=page.locator('[data-region="cue-0-slot"] text');
    await slot.waitFor({state:"attached"});
    assert.equal(await slot.getAttribute("paint-order"),"stroke");
    assert.equal(await slot.evaluate(el=>el.closest("svg").lastElementChild.contains(el)),true);
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.setViewportSize({width:560,height:520});
  let simulatedFrames=0;
  for(const program of [
    {kind:"stack",operations:["push 2","push 7","pop"]},
    {kind:"queue",capacity:4,operations:["enqueue A","enqueue B","dequeue"]},
    {kind:"tcp",start:1000,sent:300,window:1000,ack:1300},
    {kind:"crank"},{kind:"arm"},{kind:"uart",byte:65},...layouts,rcModel,cache,cooling,{...cooling,art:undefined}
  ]){
    const pair={...program,paired:true};
    const views=program.kind?simulate(pair,"",await drawSimulation(pair)):simulateModel(pair,await drawModel(pair)).views;
    for(const [j,view] of views.entries()){
      const id=(program.layout?"bound-":"simulation-")+(program.kind??program.title.replaceAll(" ","-"))+"-"+j;
      await page.evaluate(({stage,id})=>window.loadStage(stage,id),{stage:catalog.resolve(catalog.studioRef,view).stage,id});
      await page.waitForFunction(title=>document.querySelector(".stage-title strong")?.innerText===title,view.title);
      for(const [i,frame] of view.frames.entries()){
        await page.locator(".cue-list button").nth(i).click();
        await page.locator('[data-region="cue-'+i+'-'+frame[0][1]+'"]').waitFor({state:"attached"});
        const result=await page.locator(".authored-view").evaluate(svg=>{
          const labels=[...svg.querySelectorAll("[data-region] text")].map(e=>e.getBoundingClientRect());
          const bounds=svg.getBoundingClientRect();
          const problems=[];
          for(const [k,a] of labels.entries()){
            if(a.top<bounds.top-1 || a.left<bounds.left-1 || a.right>bounds.right+1 || a.bottom>bounds.bottom+1)
              problems.push("clipped "+k);
            for(const [l,b] of labels.slice(0,k).entries()){
              if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)
                problems.push("overlap "+k+" with "+l);
            }
          }
          return {problems,targets:svg.querySelectorAll('[role="button"]').length};
        });
        assert.deepEqual(result.problems,[],id+" step "+i);
        assert.equal(result.targets,frame.length,id+" step "+i);
        simulatedFrames++;
      }
    }
  }
  console.log("Verified selectable marks and rendered text bounds in",simulatedFrames,"simulation frames");
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.setViewportSize({width:1040,height:630});
  if(process.env.DYUI_TEST_STUDIO_OUTPUT){
    const live=JSON.parse(await readFile(process.env.DYUI_TEST_STUDIO_OUTPUT,"utf8"));
    const art=catalog.resolve(catalog.studioRef,prepareStudio(live).data).stage;
    await page.evaluate(s=>window.loadStage(s,"generated"),art);
    await page.getByText(live.title,{exact:true}).waitFor();
    for(const i of live.steps.keys()){
      await page.locator(".cue-list button").nth(i).click();
      assert.equal(await page.locator(".authored-view [data-region]").count(),live.frames[i].length);
      await page.screenshot({path:output+"/"+(process.env.DYUI_TEST_ROTOR?"encoder":"cache")+"-"+i+".png"});
    }
  }
  assert.deepEqual(errors,[]);
  await writeFile(output+"/report.json",JSON.stringify(report,null,2));
  console.log(report);
}finally{await browser.close()}
