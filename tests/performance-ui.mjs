// Offline, human-authored reference plans. No provider or user profile.
import assert from "node:assert/strict";
import {build} from "esbuild";
import {chromium} from "playwright-core";
import {mkdir,writeFile} from "node:fs/promises";
import {createCatalog} from "@ls/catalog";

const catalog=await createCatalog(..."abcdefgh".split("").map(c=>c.charCodeAt(0).toString(16).repeat(32)));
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
  window.reviewFrame=reviewFrame;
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
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("https://fixture.invalid/**",r=>r.fulfill({contentType:"text/html",body:'<style>body{margin:0}main{height:100vh}button{padding:0;border:0}</style><div class="workspace" data-surface="scene"><main></main></div>'}));
  await page.goto("https://fixture.invalid/");
  for(const f of bundle.outputFiles){
    if(f.path.endsWith(".css"))await page.addStyleTag({content:f.text});
    else await page.addScriptTag({content:f.text});
  }
  for(const [name,plan] of [["cycle",loop],["circuit",circuit]]){
    const {stage}=catalog.resolve(catalog.performanceRef,plan);
    const image=await page.evaluate(stage=>window.reviewFrame({width:1040,height:630,
      objects:[{op:1,band:"focus",rect:{x:0,y:0,w:1040,h:630},stage}]}),stage);
    assert.match(image,/^data:image\/png;base64,iVBOR/);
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
  await page.emulateMedia({reducedMotion:"reduce"});
  await show(loop,"cycle");
  assert.equal(await page.locator("[data-symbol]").count(),4);
  await inspect("cycle");
  await page.setViewportSize({width:380,height:620});
  await page.waitForFunction(()=>document.querySelector(".stage-board").offsetWidth<900);
  await inspect("narrow");
  await show(circuit,"circuit");
  await page.locator('[data-cue="1"][data-running="false"]').waitFor();
  await inspect("restored");
  assert.deepEqual(errors,[]);
  await writeFile(output+"/report.json",JSON.stringify(report,null,2));
  console.log(report);
}finally{await browser.close()}
