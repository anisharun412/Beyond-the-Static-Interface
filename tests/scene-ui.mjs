// Run after npm run build. Use the installed Chromium browser, no driver download.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { createServer, preview } from "vite";
import { buildSync } from "esbuild";
import { createHash } from "node:crypto";
import { createCatalog } from "@ls/catalog";

const options = { host: "127.0.0.1", port: 0 };
const server = process.env.DYUI_DEV
  ? await (await createServer({ root: "apps/desktop", server: options })).listen()
  : await preview({ root: "apps/desktop", preview: options });
let browser;
try {
  browser = await chromium.launch({ channel: process.env.DYUI_BROWSER || "msedge", headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
  await page.goto(server.resolvedUrls.local[0]);
  const form = page.locator("form");
  const focus = page.locator("article");
  const button = name => page.getByRole("button", { name });
  const shot = async name => {
    if (process.env.DYUI_SCREENSHOTS) await page.screenshot({ path: "target/scene-preview/" + name + ".png" });
  };
  await form.waitFor();
  const cold = await form.boundingBox();
  assert.ok(Math.abs(cold.y + cold.height/2 - 450) < 2);
  await shot("start");
  await button("Try a sample scene").click();
  await page.locator(".related").first().waitFor();
  await shot("wide");
  assert.match(await focus.textContent(), /The blue hour/);
  await page.locator(".related").first().click();
  await page.waitForFunction(() => document.querySelector("article .heading")?.textContent !== "The blue hour");
  await page.keyboard.press("ArrowLeft");
  for (const [width,height] of [[1080,720],[390,740],[860,540],[1536,960]]) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(([w,h]) => {
      const article = document.querySelector("article");
      return article && window.innerWidth === w && window.innerHeight === h &&
        (article.classList.contains("compact") === (w < 1000));
    },[width,height]);
    await page.waitForTimeout(120);
    await shot("scene-"+width);
    assert.equal(await page.locator(".notice").count(), 0);
    const boxes = await page.locator(".node,.composer").evaluateAll(elements => elements.map(el => el.getBoundingClientRect().toJSON()));
    for (const [i,r] of boxes.entries()) {
      assert.ok(r.x >= 0 && r.y >= 0 && r.right <= width && r.bottom <= height);
      for (const other of boxes.slice(0,i)) assert.ok(r.right <= other.x || other.right <= r.x ||
        r.bottom <= other.y || other.bottom <= r.y);
    }
  }
  await button("Close sample").click();
  const input = page.getByRole("textbox");
  await input.fill("A local note <b>without markup</b>");
  await input.press("Enter");
  await focus.waitFor();
  assert.match(await focus.textContent(), /<b>without markup<\/b>/);
  assert.equal(await focus.locator("b").count(), 0);
  await button("Remove note").click();
  await button("Try a sample scene").waitFor();
  // Exercise the read-only renderer contract without opening a real user profile.
  const bytes = buildSync({ entryPoints: ["packages/catalog/src/prose.ts"], platform: "node",
    target: "node24", format: "esm", bundle: true, write: false }).outputFiles[0].contents;
  const catalog = await createCatalog(createHash("sha256").update(bytes).digest("hex"));
  await page.addInitScript(component => {
    window.isTauri = true;
    window.__TAURI_INTERNALS__ = { invoke(command) {
      if (command !== "scene_projection") throw new Error("Unexpected native command");
      return { rev: 1, activeMs: 0, total: 1, nodes: [
        { id:"restored", component, props:{text:"From the saved scene"}, intentQ:0, intentAtMs:0 },
      ] };
    } };
  }, catalog.ref);
  await page.reload();
  await focus.waitFor();
  assert.match(await focus.textContent(), /From the saved scene/);
  assert.equal(await button("Remove note").count(), 0);
  assert.deepEqual(errors, []);
  console.log("Chromium scene smoke test passed");
} finally {
  await browser?.close();
  await server.close();
}
