import assert from "node:assert/strict";
import {build} from "esbuild";
import {chromium} from "playwright-core";
import {mkdir,writeFile} from "node:fs/promises";
import {createCatalog,regionRanges} from "@ls/catalog";
import {sha256} from "@ls/core";

const catalog=await createCatalog(..."abcdefghi".split("").map(c=>c.charCodeAt(0).toString(16).repeat(32)));
const design={version:1,parts:[
  {id:"body",label:"Housing",path:"M12 37 H90 V65 H12 Z"},
  {id:"cell",label:"Power cell",path:"M18 43 H53 V59 H18 Z M53 47 H56 V55 H53 Z"},
  {id:"control",label:"Switch",path:"M39 30 H53 Q56 30 56 34 V37 H36 V34 Q36 30 39 30 Z"},
  {id:"lens",label:"Lens",path:"M83 28 Q97 51 83 74 L78 74 V28 Z"}
]};
const props={title:"Inside a lamp",design,designHash:await sha256(design),
  values:design.parts.map((p,i)=>({id:p.id,detail:["Protects the internal parts.","Supplies electrical energy.","Connects the circuit.","Directs the light."][i]}))};
const figure=catalog.resolve(catalog.figureRef,props);
assert.equal(figure.figure.designHash,props.designHash);
assert.deepEqual(regionRanges(figure,"field").map(r=>r.id),["title"]);
assert.equal(regionRanges(figure,"focus").length,5);
for(const change of [
  f=>{f.design.parts[1].id=f.design.parts[0].id},
  f=>{f.design.parts[0].path="M10 20 L101 35"},
  f=>{f.design.parts[0].onclick="alert(1)"},
  f=>{f.design.version=2},
  f=>{f.values[0].id="missing"},
  f=>{f.values.pop()},
]){
  const altered=structuredClone(props);
  change(altered);
  assert.equal(catalog.resolve(catalog.figureRef,altered),undefined);
}
assert.equal(catalog.resolve({...catalog.figureRef,hash:"0".repeat(64)},props),undefined);
const bundle=await build({stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
  import {createRoot} from "react-dom/client";
  import {GeneratedFigure} from "./apps/desktop/src/GeneratedFigure";
  import {checkFigure,reviewDrawings} from "./apps/desktop/src/figureCheck";
  import {reviewFrame} from "./apps/desktop/src/reviewFrame";
  window.reviewFrame=reviewFrame;
  import {readHit} from "./apps/desktop/src/proseInput";
  const root=createRoot(document.querySelector("main"));
  const render=(selected,interactive=true)=>root.render(<article onClick={e=>{
    const hit=readHit("lamp",e.currentTarget,e.target,e.detail===0?"keyboard":"pointer");
    window.hit=hit;
    render(hit.regionId);
  }}><GeneratedFigure figure={window.fixture} interactive={interactive} focus selected={selected}/></article>);
  window.show=(figure,interactive=true)=>{checkFigure(figure.design.parts);window.fixture=figure;render(undefined,interactive)};
  window.check=checkFigure;
  window.review=(figures,limit=2,cancel=false)=>reviewDrawings(figures,limit,()=>cancel);
`},jsx:"automatic",bundle:true,write:false,outdir:"out",define:{"process.env.NODE_ENV":'"production"'}});
const browser=await chromium.launch({channel:"msedge",headless:true});
try{
  const page=await browser.newPage({viewport:{width:1040,height:520}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.setContent('<style>*{box-sizing:border-box}body{font:16px Segoe UI;margin:0}article{padding:24px;height:100vh}</style><main></main>');
  for(const f of bundle.outputFiles){
    if(f.path.endsWith(".css"))await page.addStyleTag({content:f.text});
    else await page.addScriptTag({content:f.text});
  }
  await page.evaluate(p=>window.show(p),props);
  await page.locator('path[data-region="part-cell"]').click();
  assert.equal((await page.evaluate(()=>window.hit)).regionId,"part-cell");
  await page.getByRole("button",{name:/Switch/}).press("Enter");
  assert.deepEqual(await page.evaluate(()=>window.hit),{nodeId:"lamp",modality:"keyboard",regionId:"part-control"});
  await page.locator('path[data-region="part-control"][data-highlight=true]').waitFor();
  await mkdir("target/figures",{recursive:true});
  await page.screenshot({path:"target/figures/keyboard.png"});
  await page.setViewportSize({width:330,height:560});
  await page.getByRole("button",{name:/Lens/}).press("Space");
  assert.equal((await page.evaluate(()=>window.hit)).regionId,"part-lens");
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),330);
  await page.evaluate(p=>window.show(p,false),props);
  await page.locator('button:disabled').first().waitFor();
  assert.equal(await page.locator('button:enabled').count(),0);
  for(const path of ["M0 0H130V10Z","<svg>","M3 3L3 3","M0 0 L","m12 12 h10"]){
    await assert.rejects(page.evaluate(parts=>window.check(parts),[{id:"bad",path},design.parts[1]]),/Part 1/);
  }
  await assert.rejects(page.evaluate(p=>window.check([p,{...p,id:"copy"}]),design.parts[0]),/hidden/);
  const lamp={id:"lamp",path:"M40 40H60V60H40Z",motion:"glow"};
  const panel={id:"panel",path:"M10 10H90V90H10Z"};
  const misplaced=[lamp,panel];
  const review=(figures,limit=2,cancel=false)=>page.evaluate(args=>window.review(...args),[figures,limit,cancel]);
  assert.deepEqual(await review([misplaced,design.parts]),{orders:[[1,0],[0,1,2,3]],repairs:1});
  await assert.rejects(review([misplaced],0),/Drawing 1. Part 1 is hidden by part 2 at rest/);
  await assert.rejects(review([misplaced],2,true),/Cancelled/);
  await assert.rejects(review([misplaced,[lamp,{...panel,after:"lamp"}]]),/Drawing 2. Part 1 is hidden/);
  await assert.rejects(review([[panel,{...panel,id:"copy"}]]),/Part 1 is hidden by part 2 at rest/);
  const stack=[lamp,{id:"rim",path:"M30 30H70V70H30Z"},panel];
  assert.deepEqual(await review([stack]),{orders:[[2,1,0]],repairs:2});
  await assert.rejects(review([stack],1),/hidden/);
  const hub={id:"hub",path:"M46 46H54V54H46Z",motion:"spin"};
  const tip={id:"tip",parent:"hub",path:"M80 48H84V52H80Z"};
  const shield={id:"shield",path:"M8 8H44V92H8Z"};
  // All three parts are visible at rest. A rotating tip disappears under
  // the shield across multiple samples. Move the shield behind the hub.
  await assert.rejects(review([[hub,tip,shield]],0),/Part 2 is hidden by part 3 during motion/);
  assert.deepEqual(await review([[hub,tip,shield]]),{orders:[[2,0,1]],repairs:1});
  // Contact lasting only one sampled pose must not trigger a reorder.
  assert.deepEqual(await review([[hub,tip,{...shield,path:"M12 44H24V56H12Z"}]]),
    {orders:[[0,1,2]],repairs:0});
  assert.equal(await page.locator("canvas").count(),0);
  const stage={title:"Power transfer",structure:"process",actors:[
    {id:"s",label:"Source",parts:["plate","signal"]},{id:"f",label:"Fan",parts:["blades"]}],
    cues:[{structure:"process",caption:"The supply drives the fan.",rows:[["s","f"]],
      routes:[{from:"s",to:"f",label:"Power"}],states:[{id:"f",activity:"active",value:"Turning"}]}]};
  for(const [name,content] of [["lamp",{figure:props}],["fan",{stage}]]){
    const frame={width:1100,height:720,objects:[{op:1,rect:{x:50,y:50,w:1000,h:620},band:"focus",...content}]};
    const png=await page.evaluate(frame=>window.reviewFrame(frame),frame);
    assert.match(png,/^data:image\/png;base64,iVBOR/);
    assert.ok(png.length<524288);
    await writeFile("target/figures/review-"+name+".png",Buffer.from(png.split(",")[1],"base64"));
    const unchanged=await page.evaluate(async f=>{
      document.body.style.background="red";
      document.body.insertAdjacentText("afterbegin","Unrelated private text");
      return window.reviewFrame(f);
    },frame);
    assert.equal(unchanged,png);
    assert.equal(await page.locator("canvas").count(),0);
  }
  console.log("Settled and moving occlusion, legal reordering, transient overlap, cancellation and repair cap passed");
  assert.deepEqual(errors,[]);
  console.log("Part hit testing, keyboard grounding, occlusion, read-only and narrow views passed");
}finally{await browser.close()}
