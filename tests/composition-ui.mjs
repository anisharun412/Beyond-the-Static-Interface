import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";

const server = await preview({root:"apps/desktop",preview:{host:"127.0.0.1",port:0}});
const browser = await chromium.launch({channel:"msedge",headless:true});
try {
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", err => errors.push(err.message));
  const button = name => page.getByRole("button",{name,exact:true});
  await page.goto(server.resolvedUrls.local[0]);
  await button("Explore the tides").click();
  const scene = page.locator("article .composition");
  const water = scene.locator("svg [data-layer]").last().locator("g");
  await scene.waitFor();
  await page.locator('.motion-layer[data-phase="settled"]').waitFor({state:"attached"});
  const position = () => water.evaluate(el => getComputedStyle(el).transform);
  const low = await position();
  await button("High tide").click();
  await scene.locator('[data-region="view-2-height"]').getByText("2.8 m").waitFor();
  await page.waitForFunction(() => {
    const water = [...document.querySelectorAll("article .composition svg [data-layer]")].at(-1).querySelector("g");
    return new DOMMatrix(getComputedStyle(water).transform).m42 === -23;
  });
  assert.notEqual(await position(),low);
  await scene.screenshot({path:"target/scene-preview/tide.png"});
  await button("Rising").press("Enter");
  await scene.locator('[data-region="view-1-height"]').click();
  await page.getByRole("button",{name:/Clear reference: 1.6 m/}).waitFor();
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>document.querySelector("article").getBoundingClientRect().right<=390);
  await button("Low tide").click();
  await button("High tide").click();
  assert.equal(await water.evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).m42),-23);
  assert.ok(await scene.evaluate(el=>el.scrollWidth<=el.clientWidth));
  await scene.screenshot({path:"target/scene-preview/tide-narrow.png"});
  assert.deepEqual(errors,[]);
  console.log("Composition motion, selection, keyboard, reduced motion and responsive layout passed");
} finally {
  await browser.close();
  await server.close();
}
