// Exercise real React players in the same field, including motion between cue layouts.
import assert from "node:assert/strict";
import {build} from "esbuild";
import {chromium} from "playwright-core";

const bundle=await build({
  stdin:{resolveDir:process.cwd(), loader:"tsx", contents:`
    import {createRoot} from "react-dom/client";
    import {LiveStage} from "./apps/desktop/src/LiveStage";
    import {StageGroup} from "./apps/desktop/src/StageGroup";
    import {timeline} from "./apps/desktop/src/cinematicTimeline";
    const data={title:"Transfer", actors:[
      {id:"a",label:"Sending station at the observatory"},{id:"b",label:"Receiving station across the valley"}
    ],cues:[
      {caption:"Begin",rows:[["a","b"]],routes:[{from:"a",to:"b",label:"Data"}]},
      {caption:"Change sides",rows:[["b","a"]],routes:[{from:"b",to:"a",label:"Acknowledgement from receiver"}]},
      {caption:"Complete",rows:[["a","b"]]}
    ]};
    const root=createRoot(document.getElementById("root"));
    const longer={...data,cues:data.cues.map((cue,i)=>i===1?{...cue,seconds:6}:cue)};
    const plan=timeline([{id:"a",stage:data,storageKey:"a"},{id:"b",stage:longer,storageKey:"b"}]);
    window.position=()=>JSON.parse(localStorage.getItem(plan.storage));
    root.render(<StageGroup plan={plan}>
      <LiveStage stage={data} interactive/>
      <LiveStage stage={longer} interactive/>
      <LiveStage stage={data} interactive={false}/>
    </StageGroup>);
  `},
  jsx:"automatic",bundle:true,write:false,outdir:"out",define:{"process.env.NODE_ENV":'"production"'}
});
const browser=await chromium.launch({channel:"msedge",headless:true});
try {
  const page=await browser.newPage({viewport:{width:1100,height:800}});
  // Skip initial autoplay so the test starts from a deterministic position
  // even on a runner with a slow cold browser launch.
  await page.emulateMedia({reducedMotion:"reduce"});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.route("https://fixture.invalid/**",route=>route.fulfill({contentType:"text/html",body:"<html></html>"}));
  await page.goto("https://fixture.invalid/");
  await page.setContent('<style>body{margin:0}button{padding:0;border:0}#root{display:grid;grid-template-columns:repeat(2,1fr);grid-auto-rows:380px}</style><div id="root"></div>');
  for(const file of bundle.outputFiles){
    if(file.path.endsWith(".css"))await page.addStyleTag({content:file.text});
    else await page.addScriptTag({content:file.text});
  }
  const stages=page.locator(".live-stage");
  const first=stages.first(), second=stages.nth(1);
  const state=()=>stages.evaluateAll(nodes=>nodes.map(n=>[n.dataset.cue,n.dataset.running]));
  const dock=page.getByRole("group",{name:"Cinematic playback"});
  await dock.getByRole("button",{name:"Play",exact:true}).waitFor();
  assert.equal(await page.locator(".stage-play").count(),1);
  assert.equal(await page.locator(".live-stage .stage-controls").count(),0);
  await page.emulateMedia({reducedMotion:"no-preference"});
  await dock.getByRole("button",{name:"Play",exact:true}).click();
  assert.deepEqual(await state(),[["0","true"],["0","true"],["0","false"]]);
  await dock.getByRole("button",{name:"Pause"}).click();
  assert.deepEqual(await state(),[["0","false"],["0","false"],["0","false"]]);
  await second.locator(".stage-area").press("ArrowRight");
  assert.deepEqual(await page.evaluate(()=>window.position()),{index:1,progress:1});
  assert.deepEqual(await state(),[["1","false"],["1","false"],["0","false"]]);
  const samples=await first.evaluate(async stage=>{
    const play=document.querySelector(".stage-play");
    if(play.innerText!=="Play")throw new Error("Cue not ready");
    play.click();
    let collisions=0,frames=0,drift=0,changes=new Set();
    const start=performance.now();
    do{
      await new Promise(requestAnimationFrame);
      const rects=[...stage.querySelectorAll(".stage-actor,.route-label")].filter(n=>getComputedStyle(n).visibility==="visible" && Number(getComputedStyle(n).opacity)>.05)
        .flatMap(n=>[n,...n.querySelectorAll(".actor-name")]).map(n=>n.getBoundingClientRect());
      changes.add(stage.querySelector(".stage-actor").style.left);
      const widths=[...document.querySelectorAll(".live-stage")].map(n=>Number(n.dataset.progress));
      drift=Math.max(drift,Math.abs(widths[0]-widths[1]));
      if(rects.some((a,i)=>rects.slice(i+1).some(b=>a.right>b.left+.5&&a.left<b.right-.5&&a.bottom>b.top+.5&&a.top<b.bottom-.5)))collisions++;
      frames++;
    }while(performance.now()-start<1200);
    return {collisions,frames,positions:changes.size,drift};
  });
  assert.ok(samples.frames>1 && samples.positions>=2);
  assert.equal(samples.collisions,0);
  assert.equal(samples.drift,0);
  await first.getByText(/Acknowledgement from receiver/).filter({visible:true}).first().waitFor();
  await second.locator(".stage-actor").first().click();
  assert.deepEqual(await state(),[["1","false"],["1","false"],["0","false"]]);
  await page.setViewportSize({width:600,height:800});
  // After reflow, interrupt a transfer on the narrow player. Measure the
  // actual wrapped labels, including the one underneath the selected actor.
  await dock.getByRole("button",{name:"Play",exact:true}).click();
  await second.locator(".courier").waitFor();
  await second.getByRole("button",{name:"Receiving station across the valley"}).click();
  assert.deepEqual(await state(),[["1","false"],["1","false"],["0","false"]]);
  const narrow=await second.evaluate(stage=>{
    const board=stage.querySelector(".stage-board").getBoundingClientRect();
    const names=[...stage.querySelectorAll(".actor-name")];
    return names.map(el=>{
      const r=el.getBoundingClientRect();
      return {inside:r.left>=board.left-.5 && r.right<=board.right+.5 &&
        r.top>=board.top-.5 && r.bottom<=board.bottom+.5,
        font:parseFloat(getComputedStyle(el).fontSize),height:r.height};
    });
  });
  assert.equal(narrow.length,2);
  assert.ok(narrow.every(n=>n.inside && n.font>=13 && n.height>2*n.font),JSON.stringify(narrow));
  // A slow on-device voice holds both players at the same cue boundary.
  await page.evaluate(()=>{
    Object.defineProperty(window,"speechSynthesis",{configurable:true,value:{
      addEventListener(){},removeEventListener(){},getVoices:()=>[{localService:true}],
      speak(utterance){
        window.lines.push([utterance.text,utterance.rate]);
        // The voice started but outlasts this cue. Without onstart this
        // simulates the separate three-second queue timeout instead.
        utterance.onstart();
        window.finishSpeech=()=>utterance.onend();
      },cancel(){}
    }});
    window.lines=[];
    window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
  });
  await dock.getByLabel("Playback speed").selectOption("2");
  await dock.getByText("Voice off").click();
  await dock.getByText("Play",{exact:true}).click();
  await page.waitForFunction(()=>[...document.querySelectorAll(".cue-list button[aria-current] i")]
    .every(el=>el.style.width==="100%") && window.finishSpeech,null,{timeout:15000});
  assert.deepEqual(await state(),[["1","true"],["1","true"],["0","false"]]);
  assert.deepEqual(await page.evaluate(()=>window.lines),[["Change sides",2]]);
  await page.evaluate(()=>window.finishSpeech());
  await page.waitForFunction(()=>document.querySelectorAll('.live-stage[data-cue="2"]').length===2);
  await page.waitForFunction(()=>window.lines.length===2);
  assert.deepEqual(await page.evaluate(()=>window.lines[1]),["Complete",2]);
  await dock.getByText("Voice on").click();
  await page.emulateMedia({reducedMotion:"reduce"});
  await dock.getByRole("button",{name:"Cue 3"}).click();
  assert.deepEqual(await state(),[["2","false"],["2","false"],["0","false"]]);
  assert.deepEqual(errors,[]);
  console.log("Shared stage controls, read-only isolation and crossing check passed",samples);
}finally{await browser.close()}
