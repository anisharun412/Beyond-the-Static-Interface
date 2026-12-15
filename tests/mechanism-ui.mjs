import assert from "node:assert/strict";
import {build} from "esbuild";
import {chromium} from "playwright-core";
import {mkdir} from "node:fs/promises";
import {createCatalog,regionRanges} from "@ls/catalog";
import {sha256} from "@ls/core";
import {compileMechanism,samplePart} from "@ls/choreography";
import {figureBeat} from "../services/scene-controller/groq-animation.mjs";

const catalog=await createCatalog(..."abcdefghij".split("").map(c=>c.charCodeAt(0).toString(16).repeat(32)));
const source=[
  {id:"body",label:"Housing",path:"M15 20 H85 V80 H15 Z"},
  {id:"switch",label:"Switch",path:"M40 32 H60 V65 H40 Z",parent:"body",motion:"press"}
];
const fan=[
  {id:"hub",label:"Hub",path:"M43 43 H57 V57 H43 Z",motion:"spin"},
  {id:"blade",label:"Blade",path:"M45 43 Q20 20 55 10 L55 43 Z M45 57 L55 57 Q80 80 45 90 Z",parent:"hub",motion:"pulse"},
  {id:"mark",label:"Indicator",path:"M48 22 H52 V27 H48 Z",parent:"blade",motion:"glow"},
  {id:"led",label:"Ready",path:"M4 6 H11 V13 H4 Z",motion:"glow",after:"hub"}
];
const drawings=[{title:"Switch",parts:source},{title:"Fan",parts:fan,afterDrawing:1}];
assert.equal(figureBeat({drawings},0).ops[1].cause,"@figure1");
assert.throws(()=>figureBeat({drawings:[drawings[1]]},0));
async function model({title,parts}){
  const design={version:2,parts};
  const props={title,design,designHash:await sha256(design),values:parts.map(({id})=>({id,detail:"Inspect "+id}))};
  return catalog.resolve(catalog.assemblyRef,props);
}
const a=await model(drawings[0]),b=await model(drawings[1]);
assert.equal(regionRanges(b,"focus").length,5);
assert.match(b.text,/Hub › Blade › Indicator/);
for(const invalid of [{parent:"blade"},{after:"led"},{motion:"script"},{parent:"unknown"}]){
  const parts=structuredClone(fan); Object.assign(parts[1],invalid);
  assert.equal(await model({title:"Invalid",parts}),undefined);
}
const left={id:"A",figure:a.figure,rect:{x:0,y:0,w:400,h:500}};
const right={id:"B",causeOf:"A",figure:b.figure,rect:{x:540,y:0,w:400,h:500}};
const plan=compileMechanism([right,left]);
assert.deepEqual(plan,compileMechanism([left,right]));
assert.throws(()=>compileMechanism([{...left,causeOf:"B"},right]),/Cyclic/);
const [first,second]=plan.objects;
assert.equal(first.end,plan.links[0].start);
assert.equal(second.start,plan.links[0].end);
assert.equal(second.parts[0].start,second.parts[1].start);
assert.equal(second.parts[3].start,second.parts[0].end);
assert.equal(samplePart(second.parts[0],first.end).active,false);
assert.equal(samplePart(second.parts[0],plan.duration).transform,"none");
const bundle=await build({stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
  import {createRoot} from "react-dom/client";
  import {StageGroup} from "./apps/desktop/src/StageGroup";
  import {GeneratedFigure} from "./apps/desktop/src/GeneratedFigure";
  import {MechanismPlayer} from "./apps/desktop/src/MechanismPlayer";
  import {checkFigure} from "./apps/desktop/src/figureCheck";
  import {readHit} from "./apps/desktop/src/proseInput";
  const root=createRoot(document.querySelector("main"));
  window.show=({a,b,plan,reduced=false,history=false})=>{
    checkFigure(a.design.parts);checkFigure(b.design.parts);
    root.render(<StageGroup><MechanismPlayer plan={plan} ready reduced={reduced} history={history}>
      {[a,b].map((figure,i)=><article key={i} onClick={e=>{window.hit=readHit("AB"[i],e.currentTarget,e.target,"pointer")}}>
        <GeneratedFigure figure={figure} nodeId={"AB"[i]} focus interactive={!history}/>
      </article>)}
    </MechanismPlayer></StageGroup>);
  };
`},jsx:"automatic",bundle:true,write:false,outdir:"out",define:{"process.env.NODE_ENV":'"production"'}});
const browser=await chromium.launch({channel:"msedge",headless:true});
try{
  await mkdir("target/motion",{recursive:true});
  const page=await browser.newPage({viewport:{width:940,height:650}});
  page.setDefaultTimeout(13000);
  const errors=[];page.on("pageerror",err=>errors.push(err.message));
  await page.route("https://fixture.invalid/**",r=>r.fulfill({contentType:"text/html",body:
    '<style>*{box-sizing:border-box}body{margin:0;font:16px Segoe UI}main{display:flex;justify-content:space-between}article{width:400px;height:640px;overflow:auto;padding:10px}</style><main></main>'}));
  await page.goto("https://fixture.invalid/");
  for(const f of bundle.outputFiles){
    if(f.path.endsWith(".css"))await page.addStyleTag({content:f.text});
    else await page.addScriptTag({content:f.text});
  }
  const show=options=>page.evaluate(p=>window.show(p),{a:a.figure,b:b.figure,plan,...options});
  await show({});
  const hub=page.locator('[data-member="hub"]');
  await page.locator('[data-member="switch"][data-active=true]').waitFor();
  assert.equal(await hub.getAttribute("data-active"),"false");
  await page.waitForFunction(()=>Number(document.querySelector("[data-transfer]").dataset.progress)>.25);
  await page.screenshot({path:"target/motion/transfer.png"});
  await page.locator('[data-member="hub"][data-active=true] [data-member="blade"][data-active=true]').waitFor();
  const blade=page.locator('path[data-region="part-blade"]');
  await blade.evaluate(el=>{
    const point=new DOMPoint(50,34).matrixTransform(el.getScreenCTM());
    const hit=document.elementFromPoint(point.x,point.y);
    if(hit!==el)throw Error("Moving path not hittable");
    hit.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}));
    hit.dispatchEvent(new MouseEvent("click",{bubbles:true}));
  });
  assert.equal((await page.evaluate(()=>window.hit)).regionId,"part-blade");
  await page.getByText("Resume",{exact:true}).first().waitFor();
  const stopped=await hub.getAttribute("style");
  await page.waitForTimeout(220);
  assert.equal(await hub.getAttribute("style"),stopped);
  await page.getByText("Resume",{exact:true}).first().click();
  await page.waitForFunction(()=>document.querySelector('[data-member="led"]').dataset.active==="true");
  await page.getByText("Replay",{exact:true}).first().click();
  await page.locator('[data-member="switch"][data-active=true]').waitFor();
  for(const options of [{history:true},{reduced:true}]){
    await show(options);
    await page.locator(".part-controls").first().waitFor({state:"detached"});
    assert.equal(await page.locator("[data-active=true]").count(),0);
  }
  assert.deepEqual(errors,[]);
  console.log("Nested transform, signal ordering, moving hit, pause/resume, replay, history and reduced motion passed");
}finally{await browser.close()}
