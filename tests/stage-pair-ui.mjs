// Exercise real React players in the same field, including motion between cue layouts.
import assert from "node:assert/strict";
import {build} from "esbuild";
import {chromium} from "playwright-core";

const bundle=await build({
  stdin:{resolveDir:process.cwd(), loader:"tsx", contents:`
    import {createRoot} from "react-dom/client";
    import {LiveStage} from "./apps/desktop/src/LiveStage";
    import {StageGroup} from "./apps/desktop/src/StageGroup";
    const data={title:"Transfer", actors:[
      {id:"a",label:"Sending station"},{id:"b",label:"Receiving station"}
    ],cues:[
      {caption:"Begin",rows:[["a","b"]],routes:[{from:"a",to:"b",label:"Data"}]},
      {caption:"Change sides",rows:[["b","a"]],routes:[{from:"b",to:"a",label:"Acknowledgement from receiver"}]},
      {caption:"Complete",rows:[["a","b"]]}
    ]};
    const root=createRoot(document.getElementById("root"));
    root.render(<StageGroup>
      <LiveStage stage={data} interactive/>
      <LiveStage stage={data} interactive/>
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
  await page.setContent('<style>body{margin:0}button{padding:0;border:0}#root{display:grid;grid-template-columns:repeat(2,1fr);grid-auto-rows:380px}</style><div id="root"></div>');
  for(const file of bundle.outputFiles){
    if(file.path.endsWith(".css"))await page.addStyleTag({content:file.text});
    else await page.addScriptTag({content:file.text});
  }
  const stages=page.locator(".live-stage");
  const first=stages.first(), second=stages.nth(1);
  const state=()=>stages.evaluateAll(nodes=>nodes.map(n=>[n.dataset.cue,n.dataset.running]));
  await first.getByRole("button",{name:"Play",exact:true}).waitFor();
  await page.emulateMedia({reducedMotion:"no-preference"});
  await first.getByRole("button",{name:"Play",exact:true}).click();
  assert.deepEqual(await state(),[["0","true"],["0","true"],["0","false"]]);
  await first.getByRole("button",{name:"Pause"}).click();
  assert.deepEqual(await state(),[["0","false"],["0","false"],["0","false"]]);
  await second.locator(".stage-area").press("ArrowRight");
  assert.deepEqual(await state(),[["1","false"],["1","false"],["0","false"]]);
  const samples=await first.evaluate(async stage=>{
    const play=stage.querySelector(".stage-play");
    if(play.innerText!=="Play")throw new Error("Cue not ready");
    play.click();
    let collisions=0,frames=0,changes=new Set();
    const start=performance.now();
    do{
      await new Promise(requestAnimationFrame);
      const rects=[...stage.querySelectorAll(".stage-actor,.route-label")].filter(n=>getComputedStyle(n).visibility==="visible" && Number(getComputedStyle(n).opacity)>.05)
        .flatMap(n=>[n,...n.querySelectorAll(".actor-name")]).map(n=>n.getBoundingClientRect());
      changes.add(stage.querySelector(".stage-actor").style.left);
      if(rects.some((a,i)=>rects.slice(i+1).some(b=>a.right>b.left+.5&&a.left<b.right-.5&&a.bottom>b.top+.5&&a.top<b.bottom-.5)))collisions++;
      frames++;
    }while(performance.now()-start<1200);
    return {collisions,frames,positions:changes.size};
  });
  assert.ok(samples.frames>1 && samples.positions>=2);
  assert.equal(samples.collisions,0);
  await first.getByText(/Acknowledgement from receiver/).filter({visible:true}).first().waitFor();
  await second.locator(".stage-actor").first().click();
  assert.deepEqual(await state(),[["1","false"],["1","false"],["0","false"]]);
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.setViewportSize({width:600,height:800});
  await first.getByRole("button",{name:"Cue 3"}).click();
  assert.deepEqual(await state(),[["2","false"],["2","false"],["0","false"]]);
  assert.deepEqual(errors,[]);
  console.log("Shared stage controls, read-only isolation and crossing check passed",samples);
}finally{await browser.close()}
