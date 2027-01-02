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
  const form = page.locator(".composer > form");
  const settled = () => page.locator('.motion-layer[data-phase="settled"]').waitFor({ state: "attached" });
  const focus = page.locator("article");
  const button = name => page.getByRole("button", { name });
  const shot = async name => {
    if (process.env.DYUI_SCREENSHOTS) await page.screenshot({ path: "target/scene-preview/" + name + ".png" });
  };
  await form.waitFor();
  const cold = await form.boundingBox();
  assert.ok(Math.abs(cold.y + cold.height/2 - 450) < 2);
  await shot("start");
  await page.emulateMedia({reducedMotion:"no-preference"});
  await button("Explore light through a prism").click();
  const drawings = page.locator(".node .drawing");
  await page.waitForFunction(()=>[...document.querySelectorAll("g[data-ink]")].some(el=>{
    const x=Number(el.getAttribute("stroke-dashoffset"));
    return x>0 && x<1;
  }));
  await settled();
  assert.equal(await drawings.count(),3);
  assert.equal(await page.locator(".threads g").count(),2);
  await shot("prism");
  await page.locator("button.related").filter({hasText:"Inside the prism"}).press("Enter");
  await focus.filter({hasText:"Inside the prism"}).waitFor();
  await settled();
  await shot("prism-focus");
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>document.querySelectorAll(".node .drawing").length===3 &&
    [...document.querySelectorAll(".node .drawing")].every(el=>el.getBoundingClientRect().right<=390));
  await settled();
  const rects=await drawings.evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
  for(const [i,a] of rects.entries()) for(const b of rects.slice(i+1)) {
    assert.ok(a.right<=b.left || b.right<=a.left || a.bottom<=b.top || b.bottom<=a.top);
  }
  await shot("prism-phone");
  await page.setViewportSize({width:1440,height:900});
  await page.reload();
  await page.emulateMedia({reducedMotion:"no-preference"});
  await button("Explore animated diagrams").click();
  const story = focus.locator("[data-story]");
  await story.waitFor();
  await page.waitForFunction(()=> {
    const reveal = [...document.querySelectorAll("article [data-stage]")].map(el=>Number(el.style.getPropertyValue("--reveal")));
    return reveal.length===4 && reveal[0]>0 && reveal[3]<1;
  });
  await settled();
  assert.equal(await story.getAttribute("data-story"), "cycle");
  await shot("story-cycle");
  const stage = story.locator('[data-region="step-1"]');
  await stage.click();
  await button(/^Clear reference: Condensation/).click();
  await button("Next item").click();
  await focus.locator('[data-story="sequence"]').waitFor();
  await settled();
  await shot("story-sequence");
  await button("Next item").click();
  await focus.locator('[data-story="compare"]').waitFor();
  await settled();
  await shot("story-compare");
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.setViewportSize({width:390,height:740});
  await page.waitForFunction(()=>document.querySelector("article")?.clientWidth < 390);
  await settled();
  assert.ok(await focus.evaluate(el=>el.scrollWidth<=el.clientWidth));
  await shot("story-phone");
  await button("Close sample").click();
  await page.setViewportSize({width:1440,height:900});
  await form.waitFor();
  await button("Try a sample scene").click();
  await page.locator(".related").first().waitFor();
  await settled();
  await shot("wide");
  assert.match(await focus.textContent(), /The blue hour/);
  await focus.locator(".heading").click();
  await button("Clear reference: The blue hour").click();
  await focus.focus();
  await page.keyboard.press("Enter");
  await button("Clear reference: The blue hour").waitFor();
  const drag = await focus.locator(".paragraph").first().evaluate(p => {
    const range = new Range();
    range.setStart(p.firstChild, 0);
    range.setEnd(p.firstChild, 16);
    const rect = range.getClientRects()[0];
    return { left: rect.left, right: rect.right, y: rect.y + rect.height / 2 };
  });
  await page.mouse.move(drag.left + 1, drag.y);
  await page.mouse.down();
  await page.mouse.move(drag.right, drag.y, { steps: 8 });
  await page.mouse.up();
  await button(/^Clear reference: Just after sunse$/).waitFor();
  await page.getByRole("textbox").fill("A reply to the selection");
  await page.getByRole("textbox").press("Enter");
  await page.locator(".reference").waitFor();
  assert.match(await page.locator(".reference").textContent(), /Just after sunse/);
  await button("Remove item").click();
  await button("Close sample").click();
  await button("Try a sample scene").click();
  await focus.locator(".heading").filter({ hasText: "The blue hour" }).waitFor();
  await settled();
  await page.locator(".related").first().click();
  await page.waitForFunction(() => document.querySelector("article .heading")?.textContent !== "The blue hour");
  await page.evaluate(() => document.addEventListener("dyui:presentation", e => {
    if (e.detail.phase === "settled") window.settledDisplay = e.detail.viewport;
  }));
  await page.keyboard.press("ArrowLeft");
  for (const [width,height] of [[1080,720],[390,740],[860,540],[1536,960]]) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(([w,h]) => {
      const article = document.querySelector("article");
      return article && window.settledDisplay?.w === w && window.settledDisplay.h === h &&
        (article.classList.contains("compact") === (w < 1000));
    },[width,height]);
    await settled();
    await shot("scene-"+width);
    assert.equal(await page.locator(".notice").count(), 0);
    const boxes = await page.locator(".node,.composer").evaluateAll(elements => elements.map(el => el.getBoundingClientRect().toJSON()));
    for (const [i,r] of boxes.entries()) {
      assert.ok(r.x >= 0 && r.y >= 0 && r.right <= width && r.bottom <= height,
        JSON.stringify({ width, height, r }));
      for (const other of boxes.slice(0,i)) assert.ok(r.right <= other.x || other.right <= r.x ||
        r.bottom <= other.y || other.bottom <= r.y);
    }
  }
  await button("Close sample").click();
  const input = page.getByRole("textbox");
  const format = page.getByRole("combobox", { name: "Local format" });
  await format.selectOption("flow");
  await input.fill("Build -> -> Deploy");
  await input.press("Enter");
  assert.ok(await button("Add to preview").isDisabled());
  assert.equal(await focus.count(), 0);
  await input.fill("Build -> Test 🧪 → Deploy");
  await input.press("Enter");
  await focus.locator('[data-region="step-1"]').waitFor();
  await settled();
  await shot("flow");
  await focus.locator('[data-region="step-1"]').press("Enter");
  await button("Clear reference: Test 🧪").click();
  await page.setViewportSize({ width: 390, height: 740 });
  await page.waitForFunction(() => window.settledDisplay?.w === 390);
  await settled();
  await shot("flow-narrow");
  await focus.locator('[data-region="step-2"]').click();
  await button("Clear reference: Deploy").click();
  await button("Remove item").click();
  await format.selectOption("text");
  await page.setViewportSize({ width: 1536, height: 960 });
  await input.fill("A local note <b>without markup</b>");
  await input.press("Enter");
  await focus.waitFor();
  assert.match(await focus.textContent(), /<b>without markup<\/b>/);
  assert.equal(await focus.locator("b").count(), 0);
  await button("Remove item").click();
  await button("Try a sample scene").waitFor();
  await settled();
  assert.equal(await page.locator(".moving").count(), 0);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(() => {
    window.phases = [];
    document.addEventListener("dyui:presentation", e => window.phases.push(e.detail));
  });
  await button("Try a sample scene").click();
  await focus.waitFor();
  await settled();
  await page.evaluate(() => {
    window.phases = [];
    const reverse = e => {
      if (e.detail.phase !== "started") return;
      window.interrupted = e.detail.generation;
      document.removeEventListener("dyui:presentation", reverse);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const card = document.querySelector('article').parentElement;
        const before = card.getBoundingClientRect();
        window.wasInert = card.closest(".motion-layer").inert;
        document.addEventListener("dyui:presentation", () => {
          const after = card.getBoundingClientRect();
          window.handoffError = Math.max(...["x","y","width","height"].map(k => Math.abs(before[k] - after[k])));
        }, { once: true });
        document.querySelector('[aria-label="Previous item"]').click();
      }));
    };
    document.addEventListener("dyui:presentation", reverse);
  });
  await button("Next item").click();
  await page.waitForFunction(() => window.phases.some(e => e.phase === "started" &&
    e.stamp.candidateId === "sample-0"));
  assert.equal(await page.evaluate(() => window.wasInert), true);
  assert.ok(await page.evaluate(() => window.handoffError < 1), "focus reversal jumped by a pixel or more");
  await page.setViewportSize({ width: 390, height: 740 });
  await page.locator("article.compact").waitFor();
  await settled();
  const { phases, interrupted } = await page.evaluate(() => ({
    phases: window.phases, interrupted: window.interrupted,
  }));
  assert.ok(interrupted);
  assert.ok(!phases.some(e => e.phase === "settled" && e.generation === interrupted));
  const last = phases.at(-1);
  assert.equal(last.phase, "settled");
  assert.equal(last.stamp.candidateId, "sample-0");
  assert.ok(last.frameId > last.sourceFrame);
  assert.equal(phases.filter(e => e.generation === last.generation && e.phase === "started").length, 1);
  assert.equal(await page.locator(".ghost").count(), 0);
  // Simulate the visibility event deterministically even in a headless, single-tab browser.
  await page.evaluate(() => {
    const hide = e => {
      if (e.detail.phase !== "started") return;
      document.removeEventListener("dyui:presentation", hide);
      window.hiddenRun = e.detail.generation;
      requestAnimationFrame(() => {
        Object.defineProperty(document, "hidden", { configurable: true, value: true });
        document.dispatchEvent(new Event("visibilitychange"));
      });
    };
    document.addEventListener("dyui:presentation", hide);
  });
  await button("Next item").click();
  await page.waitForFunction(() => document.hidden && document.querySelector(".motion-layer").inert);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await settled();
  assert.ok(await page.evaluate(() => window.phases.at(-1).generation > window.hiddenRun &&
    !window.phases.some(e => e.generation === window.hiddenRun && e.phase === "settled")));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await settled();
  await button("Close sample").click();
  await page.locator('[data-verb="contract"]').first().waitFor({ state: "attached" });
  await settled();
  assert.equal(await page.locator(".moving").count(), 0);
  // Exercise the read-only renderer contract without opening a real user profile.
  const bytes = buildSync({ entryPoints: ["packages/catalog/src/prose.ts"], platform: "node",
    target: "node24", format: "esm", bundle: true, write: false }).outputFiles[0].contents;
  const catalog = await createCatalog(createHash("sha256").update(bytes).digest("hex"), "f".repeat(64));
  await page.addInitScript(component => {
    window.isTauri = true;
    window.acks = [];
    window.requests = [];
    window.__TAURI_INTERNALS__ = { transformCallback: () => 1, async invoke(command, args) {
      if(command==="scene_chat" && sessionStorage.cinemaFixture){
        switch(args.action.type){
          case "checkpoint":window.savedSample=args.action.sample;return;
          case "list":return [{id:"scene",status:"active",title:"Message transfer"}];
          case "messages":return [
            {id:1,role:"user",body:"How does a message travel?"},
            {id:2,role:"assistant",body:"**Transfer** follows the visible route."}];
          case "projects":return {projects:[]};
          case "draft":window.savedDraft=args.action.text;return;
          case "playback":return null;
        }
      }
      if (command === "scene_agent_status" && sessionStorage.fresh)
        return {source:"environment",model:"deepseek-v4.1-flash:free",route:{protocol:"openai"}};
      if (command === "scene_agent_status") return window.localSettings
        ? { source: "offline", model: null } : { source: "environment", model: "claude-test" };
      if (command === "scene_ask") {
        window.asked = { utterance: args.utterance, reference: args.reference };
        if (args.reference) {
          const latest = window.acks.at(-1);
          if (latest?.phase !== "settled" || latest.frameId !== args.reference.frameId ||
              latest.stamp.layoutGeneration !== args.reference.stamp.layoutGeneration) throw "Stale fixture reference";
        }
        if (window.deferQuestion) {
          window.startQuestion = () => args.started.onmessage("pending-turn");
          return new Promise(resolve => { window.finishQuestion = () => resolve("Late fixture answer"); });
        }
        return "A grounded fixture answer.";
      }
      if (command === "scene_cancel_question") { window.cancelled = args; return; }
      if (command === "scene_create_content") {
        if(sessionStorage.fresh){
          window.freshTurns.push({display:args.display,original:args.originalDraft,utterance:args.utterance});
          args.started.onmessage("admitted-turn");
          return {conversational:true,revision:0,answer:"Fixture"};
        }
        if (args.utterance === "Rate limited") {
          args.started.onmessage("limited-turn");
          throw "Provider rate limit";
        }
        if (args.utterance === "hi") {
          args.started.onmessage("fixture-turn");
          args.started.onmessage("provider_request");
          await new Promise(resolve => { window.providerReplied = resolve; });
          args.started.onmessage("provider_response");
          args.started.onmessage({preview:"Hello"});
          args.started.onmessage({preview:" there"});
          args.started.onmessage({metrics:{version:1,adapter:"chat",elapsedMs:345,firstCommitMs:null,
            inputTokens:28,outputTokens:null,retries:1,rejections:{model:0,drawing:1,host:0},drawingIssues:["causality"],
            attempts:[{status:200,durationMs:50,startMs:0,review:false,input:8,output:10},
              {status:200,durationMs:275,startMs:50,review:false,input:20,output:null,retryCause:"arguments"}]}});
          await new Promise(resolve => { window.finishGreeting = resolve; });
          return { conversational:true, revision:0, answer:"Hello there!" };
        }
        window.creations = (window.creations ?? 0) + 1;
        window.noteRequest = args.utterance;
        sessionStorage.createdNote = "1";
        if (window.deferCreation) await new Promise(resolve => { window.finishCreation = resolve; });
        return { revision: 1, nodeId: "new-note" };
      }
      if (command === "scene_ground") {
        window.lastHit = args.hit;
        return { ...args.hit, scope:"committed", excerpt:"From the saved scene", contentVersion:"v1", band:"focus" };
      }
      if (command === "scene_presentation") {
        window.acks.push(args.ack);
        if (args.ack.phase==="settled" && window.rejectSettlement){
          window.rejectSettlement--;
          return false;
        }
        if (window.holdAcknowledgement && args.ack.phase === "settled") {
          window.holdAcknowledgement = false;
          return new Promise(resolve => { window.acceptFrame = () => resolve(true); });
        }
        return true;
      }
      if (command === "scene_restore_plan" || command === "scene_history_plan") {
        if (sessionStorage.rejectRestore) throw new Error("Rejected by gate");
        const { display, position, focusId, witness } = args;
        const revision = command === "scene_history_plan" ? [1, 3, 6][position - 1] : args.revision;
        window.requests.push({revision,position,focusId,witness});
        const generation = 6 + window.requests.length;
        const stamp = { version: 1, sessionId: "test", candidateId: "native-restore",
          baseRev: revision, viewEpoch: display.epoch, layoutGeneration: generation, displayGeneration: display.generation };
        const rect = { x: 12, y: 12, w: display.w-24, h: display.h-display.boxH-display.bottom-36 };
        const item = { id: focusId, source: "Saved", text: focusId === "new-note" ? "Local harvest" : revision === 2 ? "Committed second view" :
          focusId === "other" ? "Another saved note" : "From the saved scene", intentQ: 0,
          intentAtMs: 0, compact: true, rect, band: "focus" };
        const to = { ...rect, opacity: 1, contentMorph: 1 };
        if(sessionStorage.cinemaFixture){
          item.kind="diagram";
          item.contentVersion="v1";
          item.stage={title:"Transmission",actors:[{id:"a",label:"Send"},{id:"b",label:"Receive"}],
            cues:[{caption:"Ready",rows:[["a","b"]]},{caption:"Sent",rows:[["a","b"]]}]};
        }
        if (command === "scene_history_plan") {
          if (args.head !== 9 || !revision || args.revision || witness || args.delivery) throw new Error("Invalid history request");
          if (window.rejectHistory) throw new Error("History unavailable");
          if (window.holdHistory) await new Promise(resolve => { window.releaseHistory = resolve; });
          return { position: window.wrongPosition ? position + 1 : position, head: args.head, revision, plan: {
            stamp, mode: "restore", sourceFrame: 0, reducedMotion: display.reducedMotion,
            tracks: [{ item: { ...item, id: "past", text: "Saved version " + revision }, from: to, to,
              velocity: {}, verb: "hold", start: 0, duration: 0, pulse: false }] } };
        }
        window.deliver = sourceFrame => args.delivery.onmessage({
          revision: 2, plan: { stamp: { ...stamp, candidateId: "second", layoutGeneration: generation + 1 },
            mode: "live", sourceFrame, reducedMotion: display.reducedMotion,
            tracks: [{ item: { ...item, text: "Committed second view" }, from: to, to,
              velocity: {}, verb: "hold", start: 0, duration: 0, pulse: false }] },
        });
        return new Promise(resolve => {
          window.publish = () => resolve({ stamp, mode: "restore", sourceFrame: witness?.frameId ?? 0,
            reducedMotion: display.reducedMotion, tracks: [{ item, from: { ...to, opacity: 0 }, to,
              velocity: {}, verb: "materialize", start: 0, duration: 100, pulse: false }] });
          if (witness || sessionStorage.createdNote || sessionStorage.historyFixture) window.publish();
        });
      }
      if (command !== "scene_projection") throw new Error("Unexpected native command");
      if (window.missProjection || sessionStorage.failStartup) {
        window.missProjection = false;
        delete sessionStorage.failStartup;
        throw "Scene unavailable";
      }
      if(sessionStorage.fresh)return {rev:0,saveCount:0,activeMs:0,viewId:"empty",sessionId:"fresh",total:0,nodes:[]};
      if(sessionStorage.cinemaFixture)return {rev:1,saveCount:1,activeMs:0,viewId:"drawer",sessionId:"scene",total:1,
        exploration:{trail:[{id:"cpu",title:"CPU"},{id:"scene",title:"Message transfer"}],children:[{id:"cache",title:"Cache"}]},
        nodes:[{id:"new-note",component,props:{text:"Local harvest"},intentQ:0,intentAtMs:0}]};
      if (sessionStorage.emptyScene) return sessionStorage.createdNote
        ? { rev: 1, saveCount: 1, activeMs: 0, total: 1, nodes: [{ id:"new-note",component,props:{text:"Local harvest"},intentQ:0,intentAtMs:0 }] }
        : { rev: 0, saveCount: 0, activeMs: 0, total: 0, nodes: [] };
      return { rev: sessionStorage.historyFixture ? 9 : 1, saveCount: sessionStorage.historyFixture ? 4 : 1,
        activeMs: 0, total: 2, nodes: [
        { id:"restored", component, props:{text:"From the saved scene"}, intentQ:0, intentAtMs:0 },
        { id:"other", component, props:{text:"Another saved note"}, intentQ:0, intentAtMs:0 },
      ] };
    } };
  }, catalog.ref);
  await page.reload();
  await page.waitForFunction(() => !!window.publish);
  assert.equal(await focus.count(), 0);
  await input.fill("Draft while waiting");
  await input.press("Enter");
  assert.equal(await input.inputValue(), "Draft while waiting");
  assert.equal(await button("Save note").isDisabled(), true);
  assert.equal(await page.locator("nav").evaluate(nav => nav.inert), true);
  assert.equal(await focus.count(), 0);
  await page.evaluate(() => { window.holdAcknowledgement = true; window.publish(); });
  await focus.waitFor();
  await settled();
  assert.match(await focus.textContent(), /From the saved scene/);
  await page.waitForFunction(() => !!window.acceptFrame);
  assert.ok(await button("Save note").isDisabled());
  await page.evaluate(() => window.acceptFrame());
  await page.waitForFunction(() => !document.querySelector("button.save").disabled);
  assert.equal(await button("Remove item").count(), 0);
  await page.waitForFunction(() => window.acks.length === 2);
  const acks = await page.evaluate(() => window.acks);
  assert.deepEqual(acks.map(a => a.phase), ["started", "settled"]);
  assert.equal(acks[0].stamp.candidateId, "native-restore");
  assert.ok(acks[1].frameId > acks[0].frameId);
  await focus.locator(".paragraph").click();
  await button("Clear reference: From the saved scene").waitFor();
  const hit = await page.evaluate(() => window.lastHit);
  assert.equal(hit.nodeId,"restored");
  assert.equal(hit.regionId,"paragraph-0");
  assert.equal(hit.frameId,acks[1].frameId);
  assert.deepEqual(hit.stamp,acks[1].stamp);
  await page.evaluate(() => window.deliver(0));
  assert.match(await focus.textContent(), /From the saved scene/);
  await button("Next item").click();
  await focus.getByText("Another saved note").waitFor();
  await settled();
  await focus.press("Enter");
  await page.waitForFunction(() => window.lastHit.nodeId === "other");
  const warm = await page.evaluate(() => window.requests.at(-1));
  assert.equal(warm.focusId, "other");
  assert.equal(warm.witness.frameId, acks[1].frameId);
  await page.setViewportSize({ width: 840, height: 740 });
  await page.waitForFunction(() => window.acks.at(-1)?.phase === "settled" &&
    window.acks.at(-1).stamp.displayGeneration > window.lastHit.stamp.displayGeneration);
  await focus.press("Enter");
  await page.waitForFunction(() => window.lastHit.frameId === window.acks.at(-1).frameId);
  await page.evaluate(() => window.deliver(window.lastHit.frameId));
  await page.waitForFunction(() => window.acks.some(a => a.revision === 2 && a.phase === "settled"));
  assert.match(await focus.textContent(), /Committed second view/);
  await page.evaluate(() => { sessionStorage.rejectRestore = "1"; });
  await page.reload();
  await button("Continue with local notes").waitFor();
  assert.equal(await focus.count(), 0);
  await input.fill("Kept in the local preview");
  await button("Continue with local notes").click();
  await input.press("Enter");
  await focus.waitFor();
  await settled();
  assert.match(await focus.textContent(), /Kept in the local preview/);
  assert.equal(await page.evaluate(() => window.acks.length), 0);
  assert.equal(await button("Return to saved scene").count(), 0);
  await button("Remove item").click();
  await page.evaluate(() => { delete sessionStorage.rejectRestore; });
  await button("Return to saved scene").click();
  await page.waitForFunction(() => !!window.publish);
  await page.evaluate(() => window.publish());
  await focus.getByText("From the saved scene").waitFor();
  await settled();
  await focus.locator(".paragraph").first().click();
  await button("Clear reference: From the saved scene").waitFor();
  await input.fill("Explain this note.");
  await button("Ask Claude").click();
  await page.getByRole("status", { name: "Claude response" }).waitFor();
  assert.match(await page.getByRole("status", { name: "Claude response" }).textContent(), /A grounded fixture answer/);
  const asked = await page.evaluate(() => window.asked);
  const lastHit = await page.evaluate(() => window.lastHit);
  assert.equal(asked.utterance, "Explain this note.");
  assert.deepEqual(asked.reference.stamp, lastHit.stamp);
  assert.equal(asked.reference.nodeId, lastHit.nodeId);
  assert.equal(asked.reference.frameId, lastHit.frameId);
  assert.equal(await input.inputValue(), "");
  await button("Dismiss").click();
  await settled();
  await focus.locator(".paragraph").first().click();
  await button("Clear reference: From the saved scene").waitFor();
  await page.evaluate(() => { window.deferQuestion = true; });
  await input.fill("What does this note refer to?");
  await button("Ask Claude").click();
  await page.waitForFunction(() => !!window.finishQuestion);
  assert.equal(await page.evaluate(() => window.asked.utterance), "What does this note refer to?");
  await button("Clear reference: From the saved scene").click();
  await page.evaluate(() => window.startQuestion());
  await page.waitForFunction(() => window.cancelled?.turn === "pending-turn");
  assert.equal(await page.evaluate(() => window.cancelled.revision), 1);
  await page.evaluate(() => window.finishQuestion());
  await button("Ask Claude").waitFor();
  assert.equal(await input.inputValue(), "What does this note refer to?");
  assert.equal(await page.getByText("Late fixture answer").count(), 0);
  await page.evaluate(() => { sessionStorage.historyFixture = "1"; sessionStorage.failStartup = "1"; });
  await page.reload();
  await button("Return to saved scene").waitFor();
  assert.equal(await button("Create with Claude").count(), 0);
  await button("Return to saved scene").click();
  await focus.waitFor();
  await settled();
  await input.fill("Keep this draft");
  await button("History").click();
  await focus.getByText("Saved version 6").waitFor();
  await settled();
  const timeline = page.getByRole("slider", { name: "Earlier saves" });
  assert.equal(await timeline.inputValue(), "3");
  assert.equal(await timeline.evaluate(el => el === document.activeElement), true);
  await shot("history");
  assert.equal(await form.count(), 0);
  assert.equal(await button("Later").isDisabled(), true);
  await focus.locator(".paragraph").click();
  assert.equal(await page.evaluate(() => window.lastHit), undefined);
  await button("Earlier").click();
  await focus.getByText("Saved version 3").waitFor();
  await settled();
  await timeline.press("Home");
  await focus.getByText("Saved version 1").waitFor();
  await settled();
  assert.equal(await button("Earlier").isDisabled(), true);
  await page.evaluate(() => { window.rejectHistory = true; });
  await button("Later").click();
  await button("Retry saved view").waitFor();
  assert.equal(await button("Continue with local notes").count(), 0);
  await page.evaluate(() => { window.rejectHistory = false; });
  await button("Retry saved view").click();
  await focus.getByText("Saved version 3").waitFor();
  await settled();
  await page.evaluate(() => { sessionStorage.rejectRestore = "1"; });
  await button("Back to latest").click();
  await button("Retry saved view").waitFor();
  assert.equal(await focus.count(), 0);
  assert.equal(await button("Save note").isDisabled(), true);
  await page.evaluate(() => { delete sessionStorage.rejectRestore; });
  await button("Retry saved view").click();
  await focus.getByText("From the saved scene").waitFor();
  await settled();
  assert.equal(await input.inputValue(), "Keep this draft");
  assert.ok(await page.evaluate(() => window.acks.every(ack => ack.revision === 9) && !window.requests.at(-1).witness));
  await input.press("Control+Shift+h");
  await focus.getByText("Saved version 6").waitFor();
  await settled();
  const reads = () => page.evaluate(() => window.requests.filter(request => request.position).length);
  const beforeJump = await reads();
  await timeline.press("Home");
  await focus.getByText("Saved version 1").waitFor();
  await settled();
  assert.equal(await reads(), beforeJump + 1);
  await page.setViewportSize({ width: 390, height: 680 });
  await page.waitForFunction(() => document.querySelector("article")?.getBoundingClientRect().width === 366);
  await settled();
  await shot("history-narrow");
  const track = await timeline.boundingBox();
  assert.ok(track.width > 100 && track.x > 0 && track.x + track.width < 390);
  await timeline.click({ position: { x: Math.floor(track.width / 2), y: 12 } });
  await focus.getByText("Saved version 3").waitFor();
  await settled();
  assert.equal(await timeline.inputValue(), "2");
  await page.evaluate(() => { window.wrongPosition = true; });
  await timeline.press("End");
  await button("Retry saved view").waitFor();
  assert.equal(await focus.count(), 0);
  await page.evaluate(() => { window.wrongPosition = false; window.holdHistory = true; });
  await button("Retry saved view").click();
  await page.waitForFunction(() => !!window.releaseHistory);
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press("Escape");
  await page.evaluate(() => { window.holdHistory = false; window.releaseHistory(); });
  await focus.getByText("From the saved scene").waitFor();
  await settled();
  assert.equal(await input.inputValue(), "Keep this draft");
  assert.equal(await timeline.count(), 0);
  assert.ok(await page.evaluate(() => window.acks.every(ack => ack.revision === 9) && !window.lastHit));
  await page.setViewportSize({ width: 840, height: 740 });
  await page.evaluate(() => { delete sessionStorage.historyFixture; });
  await page.evaluate(() => { sessionStorage.emptyScene = "1"; });
  await page.reload();
  await input.fill("Rate limited");
  await button("Create with Claude").click();
  await button("Edit prompt").waitFor();
  assert.equal(await input.inputValue(),"");
  await button("Edit prompt").click();
  assert.equal(await input.inputValue(),"Rate limited");
  await input.fill("hi");
  await button("Create with Claude").click();
  await page.getByText("Contacting the provider…").waitFor();
  assert.equal(await input.inputValue(),"");
  await input.fill("hi");
  await page.evaluate(() => window.providerReplied());
  await page.getByText("Provider responded. Preparing your answer…").waitFor();
  assert.equal(await page.getByLabel("Partial answer").textContent(),"Hello there");
  await page.evaluate(() => window.finishGreeting());
  await page.getByText("Hello there!").waitFor();
  assert.equal(await page.getByLabel("Partial answer").count(),0);
  await page.keyboard.press("Control+,");
  await page.getByText("Last request details").click();
  await page.getByText("Input tokens 28 · Output tokens unavailable").waitFor();
  await page.getByText("Drawing checks · Transfer order or delivery").waitFor();
  await page.getByText(/Retried after unreadable tool arguments/).waitFor();
  assert.equal(await page.evaluate(()=>performance.getEntriesByName("dyui:turn").at(-1).detail.elapsedMs),345);
  await page.keyboard.press("Escape");
  assert.equal(await input.inputValue(), "hi");
  assert.equal(await focus.count(), 0);
  assert.equal(await button("Show saved item").count(), 0);
  await input.fill("Draft a harvest note");
  await page.evaluate(() => { window.missProjection = true; sessionStorage.rejectRestore = "1"; });
  await button("Create with Claude").click();
  await button("Show saved item").click();
  await button("Retry saved view").waitFor();
  assert.equal(await focus.count(), 0);
  await page.evaluate(() => { delete sessionStorage.rejectRestore; });
  await button("Retry saved view").click();
  await focus.waitFor();
  await settled();
  assert.match(await focus.textContent(), /Local harvest/);
  assert.equal(await page.evaluate(() => window.noteRequest), "Draft a harvest note");
  assert.equal(await page.evaluate(() => window.creations), 1);
  assert.equal(await input.inputValue(), "");
  await page.reload();
  await focus.waitFor();
  await settled();
  assert.match(await focus.textContent(), /Local harvest/);
  await page.evaluate(() => { delete sessionStorage.createdNote; });
  await page.reload();
  await page.evaluate(() => { window.deferCreation = true; });
  await input.fill("A note that commits just before cancellation");
  await button("Create with Claude").click();
  await page.waitForFunction(() => !!window.finishCreation);
  await button("Try a sample scene").click();
  await page.evaluate(() => window.finishCreation());
  await page.getByText("Scene saved.", { exact: true }).waitFor();
  assert.equal(await input.inputValue(), "A note that commits just before cancellation");
  assert.equal(await button("Show saved item").count(), 0);
  await button("Close sample").click();
  await button("Show saved item").click();
  await focus.waitFor();
  await settled();
  assert.match(await focus.textContent(), /Local harvest/);
  assert.equal(await page.evaluate(() => window.creations), 1);
  await page.setViewportSize({ width: 390, height: 740 });
  const settings = page.getByRole("button", { name: "Settings", exact: true });
  const key = page.getByLabel("Anthropic API key", { exact: true });
  await page.mouse.move(195,2);
  await page.locator(".top-controls.revealed").waitFor();
  await settings.click();
  await page.getByText("Managed", { exact: true }).waitFor();
  assert.equal(await key.count(), 0);
  await button("Shortcuts").click();
  await page.getByText("Keyboard shortcuts").waitFor();
  await page.keyboard.press("Escape");
  await page.evaluate(() => { window.localSettings = true; });
  await page.keyboard.press("Control+,");
  await key.waitFor();
  await shot("settings-narrow");
  assert.ok(await page.locator("dialog").evaluate(d => d.scrollWidth <= d.clientWidth));
  await page.getByRole("combobox", { name: "Model" }).selectOption("custom");
  const custom = page.getByLabel("Model ID", { exact: true });
  await custom.fill("claude-test-1");
  assert.ok(await custom.evaluate(input => input.checkValidity()));
  await key.fill("unsaved");
  await button("Save settings").click();
  await page.locator("dialog").getByRole("alert").waitFor();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+,");
  assert.equal(await key.inputValue(), "");
  await button("Close settings").click();
  await focus.waitFor();
  // Adding a shared dock remeasures the composer before the initial restore
  // is acknowledged. Releasing the same focus must converge, even at 100 ms.
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.evaluate(()=>{sessionStorage.cinemaFixture="1";});
  await page.reload();
  await page.locator(".cinematic").waitFor();
  await settled();
  await page.getByRole("button",{name:"Cue 2",exact:true}).click();
  await page.waitForTimeout(350);
  assert.ok(await page.evaluate(()=>window.requests.length<=4 && window.acks.some(a=>a.phase==="settled")));
  assert.equal(await page.locator(".live-stage").getAttribute("data-cue"),"1");
  // A rejected acknowledgement must replan the saved head without another
  // provider request. Do not unlock playback while the host is deciding.
  await page.evaluate(()=>{
    window.rejectSettlement=1;
    window.holdAcknowledgement=true;
    window.dispatchEvent(new Event("focus"));
  });
  await page.waitForFunction(()=>!!window.acceptFrame && window.rejectSettlement===0);
  assert.equal(await page.locator(".cinematic").evaluate(el=>el.inert),true);
  await page.evaluate(()=>window.acceptFrame());
  await page.locator(".cinematic:not([inert])").waitFor();
  assert.equal(await page.locator(".live-stage").getAttribute("data-cue"),"1");
  await page.evaluate(()=>{window.rejectSettlement=10;window.dispatchEvent(new Event("focus"));});
  await button("Retry saved view").waitFor();
  assert.equal(await page.evaluate(()=>window.rejectSettlement),7);
  await page.evaluate(()=>{window.rejectSettlement=0;});
  await button("Retry saved view").click();
  await page.locator(".cinematic:not([inert])").waitFor();
  await page.reload();
  await settled();
  await page.locator('.live-stage[data-running="false"][data-cue="1"]').waitFor();
  const open=page.getByRole("button",{name:"Conversation",exact:true});
  const drawer=page.getByRole("complementary",{name:"Scene conversation"});
  const bounds=()=>page.locator("article .live-stage").boundingBox();
  for(const width of [390,1280]){
    await page.setViewportSize({width,height:780});
    await page.waitForTimeout(300);
    await settled();
    const actor=page.getByRole("button",{name:"Receive",exact:true});
    await actor.press("Enter");
    await form.locator(".context").waitFor();
    await input.fill("Why this route?");
    const before=await bounds();
    assert.ok(before && before.height>150);
    const requests=await page.evaluate(()=>window.requests.length);
    await open.click();
    await drawer.getByText("Transfer",{exact:true}).waitFor();
    await page.waitForTimeout(260);
    await shot("workspace-"+width);
    const trail=page.getByRole("navigation",{name:"Exploration path"});
    assert.ok(await trail.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await trail.getByRole("button",{name:"Explore",exact:true}).waitFor();
    assert.equal(await trail.locator('[aria-current="page"]').innerText(),"Message transfer");
    assert.ok(await actor.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }),"The drawer must leave the selected actor visible");
    const label=await actor.locator(".actor-name").boundingBox();
    const overlay=await drawer.boundingBox();
    assert.ok(label.y+label.height<=overlay.y || label.y>=overlay.y+overlay.height ||
      label.x+label.width<=overlay.x || label.x>=overlay.x+overlay.width,"The label must remain readable");
    assert.deepEqual(await bounds(),before);
    assert.equal(await page.evaluate(()=>window.requests.length),requests);
    assert.ok(await form.evaluate(el=>el.offsetHeight<=64 && el.scrollWidth<=el.clientWidth+1));
    assert.ok(await drawer.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.getBoundingClientRect().bottom<=document.querySelector(".composer").getBoundingClientRect().top));
    await page.keyboard.press("Escape");
    assert.equal(await open.getAttribute("aria-expanded"),"false");
    await page.keyboard.press("Control+Shift+c");
    await drawer.waitFor();
    await input.focus();
    if(width===390)await drawer.waitFor({state:"hidden"});
    else await button("Close conversation").click();
    assert.equal(await input.inputValue(),"Why this route?");
    assert.equal(await page.evaluate(()=>window.savedDraft),"Why this route?");
    assert.equal(await page.locator(".live-stage").getAttribute("data-cue"),"1");
    await form.locator(".context").click();
  }
  await button("Response options").click();
  await page.getByLabel("Response format").selectOption("text");
  await page.keyboard.press("Escape");
  await input.press("Enter");
  await drawer.getByText("A grounded fixture answer.").waitFor();
  assert.equal(await input.inputValue(),"");
  await button("Close conversation").click();
  await button("Response options").click();
  assert.equal(await page.getByLabel("Response format").inputValue(),"auto");
  await page.evaluate(()=>{sessionStorage.fresh="1";});
  await page.reload();
  await page.locator(".model-picker").filter({hasText:"deepseek"}).first().waitFor();
  await page.evaluate(()=>{window.freshTurns=[];document.hasFocus=()=>false;});
  const inquiry="How does a belt drive work?";
  await input.fill(inquiry);
  await input.press("Enter");
  await page.getByText("Return to DyUI to continue…").first().waitFor();
  await button("Cancel request").click();
  await button("Cancel request").waitFor({state:"hidden"});
  assert.equal(await input.inputValue(),inquiry);
  await input.press("Enter");
  await page.getByText("Return to DyUI to continue…").first().waitFor();
  await page.setViewportSize({width:944,height:720});
  assert.equal(await page.evaluate(()=>window.freshTurns.length),0);
  await page.evaluate(()=>{delete document.hasFocus;});
  await page.waitForFunction(()=>window.freshTurns.length===1);
  const [admission]=await page.evaluate(()=>window.freshTurns);
  assert.equal(admission.original,inquiry);
  assert.match(admission.utterance,/Visual sources v2/);
  assert.equal(admission.display.w,944);
  assert.equal(admission.display.h,720);
  await page.waitForFunction(()=>document.querySelector("textarea")?.value==="");
  assert.deepEqual(errors, []);
  console.log("Chromium scene smoke test passed");
} finally {
  await browser?.close();
  await server.close();
}
