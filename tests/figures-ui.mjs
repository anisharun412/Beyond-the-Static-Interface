import assert from "node:assert/strict";
import {build} from "esbuild";
import {chromium} from "playwright-core";
import {mkdir} from "node:fs/promises";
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
  import {checkFigure} from "./apps/desktop/src/figureCheck";
  import {readHit} from "./apps/desktop/src/proseInput";
  const root=createRoot(document.querySelector("main"));
  const render=(selected,interactive=true)=>root.render(<article onClick={e=>{
    const hit=readHit("lamp",e.currentTarget,e.target,e.detail===0?"keyboard":"pointer");
    window.hit=hit;
    render(hit.regionId);
  }}><GeneratedFigure figure={window.fixture} interactive={interactive} focus selected={selected}/></article>);
  window.show=(figure,interactive=true)=>{checkFigure(figure.design.parts);window.fixture=figure;render(undefined,interactive)};
  window.check=checkFigure;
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
  assert.deepEqual(errors,[]);
  console.log("Part hit testing, keyboard grounding, occlusion, read-only and narrow views passed");
}finally{await browser.close()}
