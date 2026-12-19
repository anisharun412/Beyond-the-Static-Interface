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
  import {timeline} from "./apps/desktop/src/cinematicTimeline";
  import {GeneratedFigure} from "./apps/desktop/src/GeneratedFigure";
  import {MechanismPlayer} from "./apps/desktop/src/MechanismPlayer";
  import {checkFigure} from "./apps/desktop/src/figureCheck";
  import {readHit} from "./apps/desktop/src/proseInput";
  const root=createRoot(document.querySelector("main"));
  window.show=({a,b,plan,reduced=false,history=false})=>{
    checkFigure(a.design.parts);checkFigure(b.design.parts);
    root.render(<StageGroup plan={timeline([],reduced||history?undefined:plan)}><MechanismPlayer plan={plan} ready reduced={reduced} history={history}>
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
    '<style>*{box-sizing:border-box}body{margin:0;font:16px Segoe UI}main{display:flex;justify-content:space-between;flex-wrap:wrap}article{width:400px;height:640px;overflow:auto;padding:10px}main>.cinematic{width:100%}</style><main></main>'}));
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
  const stopped=await hub.getAttribute("transform");
  assert.match(stopped,/^rotate\(/);
  await page.waitForTimeout(220);
  assert.equal(await hub.getAttribute("transform"),stopped);
  await page.getByText("Resume",{exact:true}).first().click();
  await page.waitForFunction(()=>document.querySelector('[data-member="led"]').dataset.active==="true");
  await page.getByText("Replay",{exact:true}).first().click();
  await page.locator('[data-member="switch"][data-active=true]').waitFor();
  for(const options of [{history:true},{reduced:true}]){
    await show(options);
    await page.locator(".part-controls").first().waitFor({state:"detached"});
    assert.equal(await page.locator("[data-active=true]").count(),0);
  }
  const axle=await model({title:"Hinged arm",parts:[
    {id:"axle",label:"Axle",motion:"spin",path:"M5 45H15V55H5Z"},
    {id:"arm",label:"Arm",parent:"axle",motion:"pulse",path:"M15 49H99V51H15Z"}
  ]});
  const wall={id:"obstruction",rect:{x:425,y:140,w:90,h:310}};
  const next=[left,wall,{...right,figure:axle.figure}];
  const routed=compileMechanism(next,{viewport:{w:940,h:650},exclusions:[{x:410,y:465,w:120,h:185}]});
  assert.ok(routed.links[0].route.points.length>2);
  await show({plan:routed,b:axle.figure});
  await page.locator("[data-member=axle]").waitFor();
  await page.evaluate(()=>{
    const block=document.createElement("aside");
    block.style.cssText="position:absolute;left:425px;top:140px;width:90px;height:310px;border:1px solid #cfddd6;background:#f5faf8;display:grid;place-items:center;color:#204e45";
    block.textContent="Sensor";
    document.body.append(block);
  });
  const link=routed.links[0];
  const frames=await page.evaluate(async ({start,end,duration})=>{
    const input=document.querySelector(".part-controls input");
    const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set;
    const path=document.querySelector("[data-member=arm] path");
    const svg=path.ownerSVGElement;
    const move=async value=>{
      set.call(input,String(Math.round(value)));
      input.dispatchEvent(new Event("input",{bubbles:true}));
      await new Promise(requestAnimationFrame);
      if(input.valueAsNumber!==Math.round(value))throw Error("Seek failed");
    };
    const block=document.querySelector("aside").getBoundingClientRect();
    let detour=false;
    for(let i=1;i<20;i++){
      await move(start+(end-start)*i/20);
      const halo=document.querySelector("[data-transfer] circle").getBoundingClientRect();
      if(halo.right>block.left && halo.left<block.right){
        if(halo.bottom+1>block.top)throw Error("Transfer crosses sensor");
        detour=true;
      }
    }
    const angles=new Set();
    for(let i=0;i<=48;i++){
      await move(end+(duration-end)*i/48);
      const canvas=svg.getBoundingClientRect(),arm=path.getBoundingClientRect();
      angles.add(path.parentNode.parentNode.getAttribute("transform"));
      if(arm.left<canvas.left || arm.right>canvas.right || arm.top<canvas.top || arm.bottom>canvas.bottom)
        throw Error("Moving tip clipped at "+i);
    }
    await move((start+end)/2);
    return {detour,angles:angles.size};
  },{...link,duration:routed.duration});
  assert.ok(frames.detour && frames.angles>=47);
  await page.screenshot({path:"target/motion/clearance.png"});
  const blocked=compileMechanism(next,{viewport:{w:940,h:650},exclusions:[{x:425,y:0,w:90,h:650}]});
  await show({plan:blocked,b:axle.figure});
  await page.locator("[data-transfer]").waitFor({state:"detached"});
  await page.locator(".part-controls input").first().press("ArrowRight");
  await page.locator("article:last-of-type [data-acting=true]").waitFor();
  await page.locator(".part-controls input").press("Home");
  assert.equal(await page.evaluate(key=>localStorage.getItem("dyui.motion."+key),blocked.key),"0");
  console.log("Signal detour, blocked handoff and 49 sampled hinge poses passed");
  assert.deepEqual(errors,[]);
  console.log("Nested transform, signal ordering, moving hit, pause/resume, replay, history and reduced motion passed");
}finally{await browser.close()}
