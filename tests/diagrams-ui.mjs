import assert from "node:assert/strict";
import {chromium} from "playwright-core";
import {preview} from "vite";
const server=await preview({root:"apps/desktop",preview:{host:"127.0.0.1",port:0}});
const browser=await chromium.launch({channel:"msedge",headless:true});
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  page.setDefaultTimeout(18000);
  const errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  page.on("console",msg=>{if(msg.type()==="error")console.error(msg.text().slice(0,250));});
  const button=name=>page.getByRole("button",{name,exact:true});
  const waitPreview=async()=>{
    await page.locator(".diagram-draft img, .diagram-draft [role=alert]").waitFor();
    const message=page.locator(".diagram-draft [role=alert]");
    if(await message.count())throw Error(await message.innerText());
  };
  await page.goto(server.resolvedUrls.local[0]);
  await button("Diagram").click();
  await waitPreview();
  await page.screenshot({path:"target/scene-preview/diagram-editor.png"});
  const editor=page.getByLabel("Mermaid source");
  const original=await editor.inputValue();
  for (const name of ["Service architecture","Review workflow","Request sequence"]){
    await button(name).click();
    await waitPreview();
    await page.screenshot({path:"target/scene-preview/"+name.split(" ")[0]+".png"});
    console.log("Rendered",name);
  }
  for(const code of ["flowchart TD\nA[Broken","flowchart TD\nclick A callback","%%{init: {}}%%\ngraph TD"]){
    await editor.fill(code);
    await page.locator(".diagram-draft [role=alert]").waitFor();
    assert.ok(await button("Add to scene").isDisabled());
  }
  for(const code of ["classDiagram\nCustomer --> Order", "stateDiagram-v2\n[*] --> Ready\nReady --> Done",
      "mindmap\n  root((Data))\n    Read\n    Write","timeline\n  2025 : Research\n  2026 : Build",
      "flowchart LR\n subgraph API\n A[Gateway] -->|routes| B[Orders]\n end\n B --> C[(Database)]"]){
    await editor.fill(code);
    await waitPreview();
    console.log("Rendered",code.split("\n")[0]);
  }
  await button("Order data model").click();
  await waitPreview();
  assert.equal(await editor.inputValue(),original);
  await button("Add to scene").click();
  await page.locator("article .tech-image img").waitFor();
  await page.waitForFunction(()=>[...document.querySelectorAll(".diagram-actor")].some(n=>{const o=Number(getComputedStyle(n).opacity);return o>0 && o<1;}));
  const settled=()=>page.locator('.motion-layer[data-phase="settled"]').waitFor({state:"attached"});
  await settled();
  await page.screenshot({path:"target/scene-preview/er.png"});
  console.log("Labels",await page.locator(".diagram-hit").evaluateAll(els=>els.map(el=>el.title)));
  await button("CUSTOMER").first().click();
  await page.getByRole("button",{name:/Clear reference:.*CUSTOMER/}).waitFor();
  await button("Zoom in").click();
  await button("Fit diagram").click();
  await button("Source").click();
  await page.locator(".tech-code [data-region]").filter({hasText:"string email"}).click();
  await page.getByRole("button",{name:/Clear reference:.*email/}).waitFor();
  await page.locator(".tech-tools button").last().click();
  await button("Diagram").last().click();
  await button("Review workflow").click();
  await waitPreview();
  await button("Add to scene").click();
  await page.locator('article [data-format="flowchart"] img').waitFor();
  await settled();
  assert.equal(await page.locator(".node .tech-image img").count(),2);
  await page.screenshot({path:"target/scene-preview/diagram-pair.png"});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>document.querySelector("article").getBoundingClientRect().right<390);
  await settled();
  await page.screenshot({path:"target/scene-preview/diagram-narrow.png"});
  assert.deepEqual(errors,[]);
  console.log("Diagram interaction tests passed");
}finally{
  await browser.close();
  await server.close();
}
