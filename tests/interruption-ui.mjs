import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {build} from "esbuild";
import {chromium} from "playwright-core";
import {resolvePerformance} from "@ls/catalog";
import {input} from "./slider-fixture.mjs";
import {resolveStudio} from "../packages/catalog/src/studio.ts";
import {storyboardFilm} from "../services/scene-controller/src/simulation/storyboard.ts";
import {routeAlternatives,wiringAlternatives} from "../services/scene-controller/src/alternatives.ts";
import {relationships} from "../services/scene-controller/src/relationships.ts";
import {stimulus,tasks} from "../tools/evaluation/src/interruption.ts";
import {report} from "../tools/evaluation/src/score-pilot.mjs";

const browser=await chromium.launch({channel:"msedge",headless:true});
try{
  const page=await browser.newPage({viewport:{width:1100,height:700},acceptDownloads:true});
  page.setDefaultTimeout(20000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  const pair=routeAlternatives(stimulus(0).pair);
  pair[1].cues[1].caption="Test → Check. The hypothetical build goes to a second review before it can be queued.";
  const channels=pair.map((scene,i)=>({id:"node"+i,storageKey:"p2-test-"+i,stage:resolvePerformance(scene)}));
  const bundle=await build({stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
    import {createRoot} from "react-dom/client";
    import {LiveStage} from "./apps/desktop/src/LiveStage";
    import {StageGroup} from "./apps/desktop/src/StageGroup";
    import {timeline} from "./apps/desktop/src/cinematicTimeline";
    import {readHit} from "./apps/desktop/src/proseInput";
    const root=createRoot(document.querySelector("main"));
    document.addEventListener("pointerdown",e=>{
      const card=e.target.closest("article");
      if(card)window.hit=readHit(card.id,card,e.target,"pointer");
    },true);
    window.mount=(channels,key)=>root.render(<StageGroup key={key} plan={timeline(channels)}>
      <div className="field">{channels.map(c=><article className="node" key={c.id} id={c.id}>
        <LiveStage stage={c.stage} interactive/>
      </article>)}</div>
    </StageGroup>);
  `},jsx:"automatic",bundle:true,write:false,outdir:"out",define:{"process.env.NODE_ENV":'"production"'}});
  await page.route("https://fixture.invalid/**",r=>r.fulfill({contentType:"text/html",body:
    '<style>body{margin:0;font:16px Segoe UI}button{padding:0;border:0}.field{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.node{height:430px;min-width:0}</style><main class="workspace" data-surface="scene"></main>'}));
  await page.goto("https://fixture.invalid/");
  for(const file of bundle.outputFiles){
    if(file.path.endsWith(".css"))await page.addStyleTag({content:file.text});
    else await page.addScriptTag({content:file.text});
  }
  await page.evaluate(c=>window.mount(c,"live"),channels);
  const click=name=>page.getByRole("button",{name,exact:true}).click();
  await click("Cue 1");
  await page.locator(".stage-play").click();
  await page.waitForFunction(()=>Number(document.querySelector(".live-stage[data-cue='1']")?.dataset.transfer)>.05);
  const actor=page.locator("#node1 [data-region=cue-1-p1]");
  await actor.click();
  const samples=()=>page.locator(".live-stage").evaluateAll(els=>els.map(e=>[+e.dataset.cue,+e.dataset.progress,+e.dataset.transfer,e.dataset.running]));
  const held=await samples();
  assert.equal(held.length,2);
  assert.equal(held[0][0],1);
  assert.equal(held[0][1],held[1][1]);
  assert.ok(held[0][2]>0 && held[0][2]<1 && Math.abs(held[0][2]-held[1][2])<1e-8);
  assert.ok(held.every(a=>a[3]==="false"));
  const hit=await page.evaluate(()=>window.hit);
  assert.equal(hit.nodeId,"node1");
  assert.ok(Math.abs(relationships({performance:pair[1]},hit).state.transfers[0]-held[1][2])<1e-8);
  await page.screenshot({path:"target/p2-pair.png"});
  await page.setViewportSize({width:850,height:690});
  await page.evaluate(c=>window.mount(c,"reopen"),channels);
  await page.waitForTimeout(350);
  assert.deepEqual(await samples(),held);
  for(const id of ["node0","node1"]){
    assert.equal(await page.locator("#"+id+" .stage-actor").count(),6);
    assert.ok(await page.locator("#"+id+" .stage-area").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  }
  await click("Cue 3");
  await page.waitForFunction(()=>document.querySelector(".live-stage").dataset.cue==="2");
  assert.ok((await samples()).every(a=>a[2]===1));
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.waitForFunction(()=>document.querySelector(".live-stage").dataset.running==="false");
  await click("Cue 2");
  await page.waitForFunction(()=>document.querySelector(".live-stage").dataset.cue==="1");
  assert.ok((await samples()).every(a=>a[2]===1));
  await page.emulateMedia({reducedMotion:"no-preference"});
  console.log("Paired desktop clock, local hit, narrow layout, seek and checkpoint verified.");

  const films=wiringAlternatives(storyboardFilm(input,"Show a linear potentiometer with a sliding wiper."));
  const sliders=films.map((film,i)=>({id:"slider"+i,stage:resolveStudio(film)}));
  await page.setViewportSize({width:1200,height:655});
  await page.evaluate(c=>window.mount(c,"sliders"),sliders);
  await page.locator("#slider0").waitFor();
  await click("Cue 3");
  await page.waitForFunction(()=>document.querySelector("#slider0 .live-stage").dataset.cue==="2");
  await page.locator("#slider0 [data-region=cue-2-story-wiper]").focus();
  await page.keyboard.press("Enter");
  const readouts=await page.locator("[data-fraction]").evaluateAll(els=>els.map(e=>+e.dataset.fraction));
  assert.equal(readouts.length,2);
  assert.ok(readouts[0]>.7 && Math.abs(readouts[0]+readouts[1]-1)<1e-9);
  const state=relationships({studio:films[0]},{regionId:"cue-2-story-wiper",studioSample:{index:2,progress:1,entrance:1}}).state;
  assert.equal(readouts[0],state.slider.outputFraction);
  await page.screenshot({path:"target/p2-sliders.png"});
  console.log("Opposite slider outputs match selection at the same held frame.");
  const requests=[];
  page.on("request",r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
  await page.goto(pathToFileURL(resolve("target/interruption-pilot.html")).href);
  const phase=s=>page.locator('main[data-phase="'+s+'"]').waitFor();
  await phase("start");
  await page.screenshot({path:"target/p2-pilot.png"});
  await click("I agree · Begin");await click("Start this trial");
  await click("Withdraw and clear");await phase("start");
  await page.locator("select").selectOption("4");
  await click("I agree · Begin");
  for(let i=0;i<tasks.length;i++){
    await phase("learn");await click("Start this trial");
    await phase("interrupt");await click("Resume both paths");
    await phase("branch");
    if(i===0)await page.screenshot({path:"target/p2-study.png"});
    const {alternative,actors}=stimulus(i).pair;
    const label=id=>actors.find(a=>a.id===id).label;
    await phase("predict");await click(label(alternative[2].to));
    await phase("track");await click(label(alternative[0].to));
    await phase("rate");await click("3");
  }
  for(let i=0;i<tasks.length;i++){
    const {alternative,actors}=stimulus(i).pair;
    await phase("recall");await click(actors.find(a=>a.id===alternative[1].to).label);
  }
  await phase("done");
  const [download]=await Promise.all([page.waitForEvent("download"),click("Export responses")]);
  const record=JSON.parse(await readFile(await download.path(),"utf8"));
  const receipt=await page.getByRole("status").locator("code").textContent();
  assert.equal(download.suggestedFilename(),"dyui-pilot-"+receipt+".json");
  const [copy]=await Promise.all([page.waitForEvent("download"),click("Export responses")]);
  assert.equal(copy.suggestedFilename(),download.suggestedFilename());
  assert.deepEqual(JSON.parse(await readFile(await copy.path(),"utf8")),record);
  const results=report([record]);
  for(const arm of Object.values(results.standard.arms)){
    assert.equal(arm.trials,2);
    assert.deepEqual(arm.correct,{prediction:2,tracking:2,recall:2});
  }
  await click("Clear session");await phase("start");
  assert.equal(await page.locator("code").count(),0);
  await page.goto(pathToFileURL(resolve("target/pilot-results.html")).href);
  await click("Explore synthetic example");
  await page.getByText("+16.7 pp",{exact:true}).waitFor();
  await page.screenshot({path:"target/pilot-example.png",fullPage:true});
  await click("Reduced motion (1)");
  await page.getByText(/Motion was suppressed/).waitFor();
  const choose=page.locator("input[type=file]");
  const sample={name:"session.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(record))};
  await choose.setInputFiles([sample,{...sample,name:"other.json"}]);
  await page.getByRole("alert").filter({hasText:/identical responses/}).waitFor();
  assert.equal(await page.locator("table").count(),0);
  await choose.setInputFiles([sample,{...sample,name:"incomplete.json",buffer:Buffer.from("{}")}]);
  await page.locator("[role=alert]").filter({hasText:"File 2"}).waitFor();
  await choose.setInputFiles([sample]);
  await page.getByText(/Local files · 1 sessions?/).waitFor();
  const [summary]=await Promise.all([page.waitForEvent("download"),click("Save aggregate JSON")]);
  const aggregate=JSON.parse(await readFile(await summary.path(),"utf8"));
  assert.deepEqual(aggregate,{source:"local-import",...results});
  assert.ok(!JSON.stringify(aggregate).includes(receipt));
  await click("Clear results");
  assert.equal(await page.locator("table").count(),0);
  assert.deepEqual(requests,[]);
  assert.deepEqual(errors,[]);
  console.log("Synthetic six-trial pilot, delayed recall, local export and withdrawal verified. No human data.");
}finally{await browser.close()}
