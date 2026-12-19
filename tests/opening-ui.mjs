import assert from "node:assert/strict";
import {build} from "esbuild";
import {chromium} from "playwright-core";
import {openingPublisher} from "../services/scene-controller/opening.mjs";

let opening;
openingPublisher({sceneTurn:true,handoff:{revision:0},
  utterance:"An empty three-line direct mapped cache receives blocks 3, 0, 3, 3, 2."},
  {directScenes:true},value=>{opening=value;});
assert.equal(opening.steps.length,2);
const bundle=await build({
  stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
    import {createRoot} from "react-dom/client";
    import {OpeningPlayer} from "./apps/desktop/src/OpeningPlayer";
    const root=createRoot(document.getElementById("root"));
    window.opens=[];
    window.show=(ready=false,failed=false,key="same",active=true)=>root.render(<OpeningPlayer key={key} active={active}
      opening={${JSON.stringify(opening)}} ready={ready} failed={failed}
      onOpen={n=>window.opens.push(n)} onDismiss={()=>root.render(null)}/>);
    window.show();
  `},jsx:"automatic",bundle:true,write:false,outdir:"out",define:{"process.env.NODE_ENV":'"production"'}
});
const browser=await chromium.launch({channel:"msedge",headless:true});
try{
  const page=await browser.newPage({viewport:{width:390,height:740},reducedMotion:"no-preference"});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.setContent('<div id="root"></div>');
  for(const file of bundle.outputFiles){
    if(file.path.endsWith(".css"))await page.addStyleTag({content:file.text});
    else await page.addScriptTag({content:file.text});
  }
  const btn=name=>page.getByRole("button",{name,exact:true});
  const values=page.locator(".opening-readings");
  const opens=()=>page.evaluate(()=>window.opens);
  await btn("Pause").waitFor();
  // The provider misses both deadlines. Keep the last confirmed readings.
  await page.getByText(/Holding this step/).waitFor({timeout:19000});
  assert.match(await values.innerText(),/Block 3/);
  assert.deepEqual(await opens(),[]);
  await btn("Previous opening cue").click();
  const reading=btn("Line 0 · empty");
  await reading.press("Enter");
  const before=await values.innerText();
  await page.evaluate(()=>window.show(true,false,"same",false));
  await values.waitFor({state:"hidden"});
  assert.deepEqual(await opens(),[]);
  await page.evaluate(()=>window.show(true));
  await btn("Continue to scene").waitFor();
  assert.equal(await reading.getAttribute("aria-pressed"),"true");
  assert.equal(await values.innerText(),before);
  assert.deepEqual(await opens(),[]);
  await btn("Continue to scene").click();
  assert.deepEqual(await opens(),[1]);

  // No user intervention. A fast reply waits for the reading boundary.
  await page.evaluate(()=>window.show(true,false,"automatic"));
  await btn("Pause").waitFor();
  assert.deepEqual(await opens(),[1]);
  await page.waitForFunction(()=>window.opens.length===2);
  assert.deepEqual(await opens(),[1,1]);
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.evaluate(()=>window.show(true,false,"quiet"));
  await btn("Continue to scene").waitFor();
  await btn("Next opening cue").click();
  await btn("Continue to scene").click();
  assert.deepEqual(await opens(),[1,1,2]);

  await page.evaluate(()=>window.show(false,true,"failed"));
  await btn("Close preview").waitFor();
  assert.match(await values.innerText(),/empty/);
  await btn("Close preview").click();
  await values.waitFor({state:"detached"});
  assert.deepEqual(await opens(),[1,1,2]);
  assert.deepEqual(errors,[]);
  console.log("Delayed, held, automatic, reduced-motion and failed openings passed");
}finally{await browser.close();}
