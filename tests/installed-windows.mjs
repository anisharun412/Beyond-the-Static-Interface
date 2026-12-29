// Run after installing a debug build, with DyUI closed. Only the child gets
// WebView2 automation flags. Never exercise the user's normal database.
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright-core";

assert.equal(process.platform, "win32");
// A second, debug-only Tauri identifier permits settings regression tests
// without interrupting a running production instance. Require its own DB.
const isolated=process.argv.includes("--isolated-build");
const metricsSmoke=process.argv.includes("--turn-metrics");
if(metricsSmoke)assert.ok(isolated,"Use a separate debug identifier for request diagnostics");
const exe = isolated ? join(process.cwd(),"target","debug","dyui-desktop.exe")
  : join(process.env.LOCALAPPDATA, "DyUI", "dyui-desktop.exe");
const id = randomUUID().replaceAll("-", "");
const root = join(process.env.LOCALAPPDATA, isolated?"dev.dyui.desktop.smoke":"dev.dyui.desktop", "test-profiles", id);
const db = join(root, "scene.sqlite3");
assert.ok(existsSync(exe) && !existsSync(root));
const output = "target/installed-test";
mkdirSync(output, { recursive: true });
console.log("Testing", exe, "with disposable profile", id);

// A successful visual turn leaves the scene clear. Inspect its transcript
// without switching workspaces or changing the witnessed layout.
async function readSceneReply(page,expected) {
  const toggle=page.locator('.conversation-toggle[data-response="true"]');
  await toggle.waitFor();
  if(await toggle.getAttribute("aria-expanded")==="false")await toggle.click();
  const reply=page.locator(".scene-conversation .agent-answer");
  await (expected?reply.filter({hasText:expected}):reply).waitFor();
  const text=await reply.innerText();
  await page.getByRole("button",{name:"Close conversation"}).click();
  return text;
}

async function launch(run) {
  const server = createServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  const env = { ...process.env, DYUI_TEST_PROFILE: id,
    WEBVIEW2_USER_DATA_FOLDER: join(root, "WebView"),
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=" + port };
  delete env.DYUI_AGENT_MODEL;
  delete env.DYUI_ANTHROPIC_API_KEY;
  if(metricsSmoke)env.DYUI_OFFLINE_SCENE_SMOKE="1";
  if (["--chat-auto","--markdown","--desktop", "--shell-scenes", "--living", "--diagrams", "--freeform", "--stories", "--greeting", "--csv-evidence", "--tasks", "--scene-turns", "--interrupt", "--redirect", "--keyboard-redirect"].some(flag => process.argv.includes(flag))) {
    env.DYUI_OFFLINE_SCENE_SMOKE = "1";
  }
  const trace = env.DYUI_OFFLINE_SCENE_SMOKE === "1" && env.DYUI_TEST_TRACE === "1";
  const child = spawn(exe, [], { env, windowsHide: false, stdio: trace ? ["ignore","ignore","inherit"] : "ignore" });
  let browser, page;
  try {
    const endpoint = "http://127.0.0.1:" + port;
    for (let n = 0; n < 240; n++) {
      assert.equal(child.exitCode, null, "DyUI exited early. Close any other instance before testing.");
      if (existsSync(db) && (await fetch(endpoint + "/json/version").catch(() => null))?.ok) break;
      await delay(250);
    }
    assert.ok(existsSync(db), "Isolated profile missing. Refusing to enter test notes.");
    if(env.DYUI_OFFLINE_SCENE_SMOKE==="1"){
      // Activate the native window before attaching CDP. Late activation can
      // invalidate a verified frame in the middle of restoring a held beat.
      const activation=execFileSync("powershell.exe",["-NoProfile","-Command",
        "(New-Object -ComObject WScript.Shell).AppActivate("+child.pid+")"],{windowsHide:true,encoding:"utf8"});
      if(trace) console.log("Native window activation",activation.trim());
    }
    browser = await chromium.connectOverCDP(endpoint, { timeout: 15000 });
    for (let n = 0; n < 80 && !page; n++) {
      page = browser.contexts().flatMap(c => c.pages()).find(p =>
        /^https?:\/\/tauri\.localhost\//.test(p.url()));
      if (!page) await delay(250);
    }
    assert.ok(page, "The installed Tauri WebView did not load");
    page.setDefaultTimeout(25000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.bringToFront();
    await page.evaluate(()=>{
      document.title="DyUI test";
      const tag=document.createElement("div");
      tag.textContent="DyUI test · temporary profile";
      tag.setAttribute("aria-hidden","true");
      tag.style.cssText="position:fixed;right:8px;bottom:4px;z-index:1000;background:#422e25;color:white;font:12px system-ui;padding:2px 8px;border-radius:6px;pointer-events:none";
      document.body.appendChild(tag);
    });
    const input = page.getByRole("textbox", { name: "Scene input" });
    const button = name => page.getByRole("button", { name, exact: true });
    const settled = async text => {
      const expected = page.locator("article").getByText(text, {exact:true});
      if (env.DYUI_OFFLINE_SCENE_SMOKE === "1") {
        const failure = page.locator(".agent-answer").filter({
          hasText: /could not finish|worker stopped|was interrupted|provider rejected|could not be accepted|unavailable for this question|scene changed/i,
        });
        await expected.or(failure).first().waitFor();
        if (await failure.isVisible()) throw new Error("Offline scene fixture failed: " + await failure.innerText());
      }
      await expected.waitFor();
      await page.locator('.motion-layer[data-phase="settled"]').waitFor({state:"attached"});
    };
    await input.or(page.getByRole("navigation",{name:"Explanation playback"})).or(page.locator(".desk-work")).first().waitFor();
    await button("Settings").waitFor();
    if (env.DYUI_OFFLINE_SCENE_SMOKE === "1") {
      await page.waitForFunction(()=>document.hasFocus());
      if(trace) {
        page.on("close",()=>console.log("Test WebView closed"));
        child.on("exit",code=>console.log("Test child exit",code));
        page.on("console",msg=>{if(msg.type()==="error")console.log(msg.text().slice(0,200));});
      }
    }
    async function foreground(){
      if(!await page.evaluate(()=>document.hasFocus())){
        execFileSync("powershell.exe",["-NoProfile","-Command",
          "(New-Object -ComObject WScript.Shell).AppActivate("+child.pid+")"],{windowsHide:true});
        await page.bringToFront();
      }
      await page.waitForFunction(()=>document.hasFocus());
    }
    await run({ page, input, button, settled, foreground });
    assert.deepEqual(errors, []);
  } catch (error) {
    if (page) {
      console.error((await page.locator("body").innerText({timeout:3000}).catch(() => "")).slice(0,800));
      await page.screenshot({path:output + "/failure.png", timeout:4000}).catch(() => {});
    }
    throw error;
  } finally {
    await browser?.close().catch(() => {});
    if (child.exitCode === null) {
      // Only ask the exact test child to close, never terminate a pre-existing window.
      execFileSync("powershell.exe", ["-NoProfile", "-Command",
        "$p=Get-Process -Id " + child.pid + " -ErrorAction SilentlyContinue; if (!$p) { exit 0 }; $null=$p.CloseMainWindow()"],
        { windowsHide: true });
      for (let n = 0; n < 100 && child.exitCode === null; n++) await delay(150);
      assert.notEqual(child.exitCode, null, "Test window did not close normally");
    }
  }
}

// Exercise a real pre-upgrade install, then migrate a SQLite backup of that
// disposable profile with the new install. The original remains available.
const fixture=join(output,"upgrade-fixture.json");
function eventHashes(path){
  return execFileSync("python",["-c",
    "import pathlib,sqlite3,sys,json; db=sqlite3.connect(pathlib.Path(sys.argv[1]).as_uri()+'?mode=ro',uri=True); print(json.dumps(db.execute('SELECT session_id,seq,hash FROM event ORDER BY session_id,seq').fetchall()))",
    path],{encoding:"utf8"}).trim();
}
if(metricsSmoke){
  await launch(async({page,input,button,foreground})=>{
    await foreground();
    await input.fill("hi");
    await button("Send").click();
    await page.locator(".desk-thread").getByText("Hello! What would you like to explore?").waitFor({timeout:120000});
    const report=await page.evaluate(()=>performance.getEntriesByName("dyui:turn").at(-1)?.detail);
    assert.equal(report.version,1);
    assert.deepEqual(report.attempts,[]);
    assert.equal(report.inputTokens,null);
    assert.equal(report.outputTokens,null);
    assert.equal(report.firstCommitMs,null);
    assert.ok(report.elapsedMs>0);
    await page.keyboard.press("Control+,");
    await page.getByText("Last request details").click();
    await page.getByText("Input tokens unavailable · Output tokens unavailable").waitFor();
    await page.screenshot({path:output+"/turn-metrics.png"});
  });
  console.log("Offline SDK through native metrics channel and Settings passed");
  process.exit(0);
}

if(process.argv.includes("--chat-auto")){
  await launch(async({page,input,button,settled,foreground})=>{
    page.setDefaultTimeout(120000);
    const format=page.getByRole("combobox",{name:"Response format"});
    const effort=page.getByRole("combobox",{name:"Reasoning effort"});
    await format.waitFor();
    assert.equal(await format.inputValue(),"auto");
    for(const selector of [".desk-rail",".rail-list"]){
      const style=await page.locator(selector).evaluate(el=>{
        const css=getComputedStyle(el);
        return [css.scrollbarWidth,css.overflowY];
      });
      assert.deepEqual(style,["none","auto"]);
    }
    await effort.selectOption("high");
    for (const shortcut of [false,true,false]) {
      const previous=await input.elementHandle();
      if(shortcut)await page.keyboard.press("Control+n");
      else await button("New chat").click();
      await previous.waitForElementState("hidden");
      await format.waitFor();
      assert.equal(await button("Open chat New chat").count(),0);
      assert.equal(await effort.inputValue(),"high");
    }
    const count=()=>Number(execFileSync("python",["-c",
      "import sqlite3,sys,pathlib; print(sqlite3.connect(pathlib.Path(sys.argv[1]).as_uri()+'?mode=ro',uri=True).execute('SELECT count(*) FROM session').fetchone()[0])",db]));
    assert.equal(count(),1);
    const send=async prompt=>{
      await foreground();
      await input.fill(prompt);
      await button("Send").click();
    };
    await send("hi");
    await button("Cancel request").waitFor();
    await page.waitForFunction(()=>document.querySelector(".turn.user") && document.querySelector("textarea").value==="");
    await input.fill("My next question");
    await page.locator(".desk-thread").getByText("Hello! What would you like to explore?").waitFor();
    assert.equal(await input.inputValue(),"My next question");
    await button("Open chat hi").waitFor();
    await format.selectOption("text");
    await send("Explain the eclipse.");
    await page.locator(".turn.assistant").nth(1).getByText("The Moon crosses the line of sight.").waitFor();
    assert.equal(await format.inputValue(),"auto");
    await send("Explain the eclipse without any diagrams.");
    await page.locator(".turn.assistant").nth(2).getByText("The Moon crosses the line of sight.").waitFor();
    assert.equal(await button("Scene").count(),0);
    await page.screenshot({path:output+"/chat-auto.png"});
    await send("How does an eclipse work?");
    await settled("The Moon crosses the line of sight.");
    await readSceneReply(page);
    await button("Chat").click();
    await button("Open current scene").waitFor();
    await button("New chat").click();
    await page.locator(".workspace[data-surface=chat]:not(:has(.desk-thread))").waitFor();
    assert.equal(count(),2);
    await button("Open chat hi").click();
    await button("Open current scene").waitFor();
    await button("New chat").click();
    await page.locator(".workspace[data-surface=chat]:not(:has(.desk-thread))").waitFor();
    assert.equal(count(),2);
    assert.equal(await button("Open chat New chat").count(),0);
    await send("How does a CI check work?");
    const interrupted=page.locator(".agent-answer");
    await interrupted.getByText(/Scene changes were saved.*rate limit/).waitFor();
    assert.equal(await button("Edit prompt").count(),0);
    assert.equal(await input.inputValue(),"");
    await interrupted.getByRole("button",{name:"Dismiss"}).click();
    await page.locator(".workspace[data-surface=scene] .node").first().waitFor();
    await button("Chat").click();
    await button("Open current scene").waitFor();
  });
  console.log("Verified Auto visuals, both text overrides, effort, chat recovery, empty session reuse and a rate limit after commit.");
  process.exit(0);
}
if(process.argv.includes("--markdown")){
  const prompt="Walk me through a CI check.";
  const verify=async reply=>{
    await reply.getByRole("heading",{name:"From commit to CI",level:2}).waitFor();
    assert.equal(await reply.locator("p strong").innerText(),"push");
    assert.equal(await reply.locator("ol li").count(),2);
    assert.equal(await reply.getByRole("columnheader").count(),2);
    assert.equal(await reply.locator("tbody tr").count(),2);
    assert.equal(await reply.locator("pre code").innerText(),"npm test");
    assert.equal(await reply.locator("blockquote").count(),1);
    assert.equal(await reply.locator('input[type="checkbox"]:disabled').count(),2);
    assert.equal(await reply.locator('input:checked').count(),1);
  };
  await launch(async({page,input,button,foreground})=>{
    page.setDefaultTimeout(90000);
    await button("Send").waitFor();
    await button("Manage current chat").waitFor();
    await page.screenshot({path:output+"/indigo-home.png"});
    await input.fill(prompt);
    await input.press("Enter");
    const reply=page.locator(".desk-thread .reply");
    await verify(reply);
    assert.equal(await page.locator(".turn.user .reply").count(),0);
    await page.screenshot({path:output+"/indigo-answer.png"});
    await page.evaluate(()=>{
      Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{window.copiedCode=text;}}});
    });
    await reply.getByRole("button",{name:"Copy code"}).click();
    assert.equal(await page.evaluate(()=>window.copiedCode),"npm test");
    await page.keyboard.press("Control+k");
    await button("Chat history").click();
    await verify(page.locator("dialog[open] .reply"));
    await button("Close").click();
    await button("Work").click();
    if(await button("Background").isVisible())await button("Background").click();
    await page.getByLabel("Background question").fill(prompt);
    await foreground();
    await button("Ask in background").click();
    await verify(page.locator(".desk-work .reply"));
    await page.screenshot({path:output+"/indigo-work.png"});
    await button("Chat").click();
    await foreground();
    await input.fill("Check inert response content");
    await page.waitForFunction(()=>document.hasFocus() && document.querySelector("form .submit:enabled"));
    await input.press("Enter");
    const last=page.locator(".turn.assistant").last();
    await last.getByText(/Illustration/).or(page.locator("form .agent-answer")).first().waitFor();
    await last.getByText(/Illustration/).first().waitFor({timeout:5000});
    assert.equal(await last.locator("img,a,script,iframe").count(),0);
    assert.equal(await page.evaluate(()=>window.unsafe),undefined);
  });
  await launch(async({page})=>{
    await verify(page.locator(".desk-thread .reply").first());
    await page.setViewportSize({width:390,height:680});
    await page.waitForFunction(()=>innerWidth===390);
    assert.ok(await page.locator(".desk-thread").evaluate(el=>el.scrollWidth<=el.clientWidth));
  });
  console.log("Verified Markdown layout, code copy handler, inert HTML, history, Work, restart and narrow width.");
  process.exit(0);
}
if(process.argv.includes("--shell-scenes")){
  await launch(async({page,input,button,settled,foreground})=>{
    page.setDefaultTimeout(60000);
    await button("Solar eclipse").click();
    await button("Close sample").waitFor();
    await button("Chat").click();
    await button("Write a note").click();
    await input.fill("Crossing the sky");
    await button("Save note").click();
    await settled("Crossing the sky");
    await button("Chat").click();
    await button("Scene").click();
    await settled("Crossing the sky");
    await button("Work").click();
    if(await button("Background").isVisible())await button("Background").click();
    await page.getByLabel("Background question").fill("Explain the eclipse.");
    await foreground();
    await button("Ask in background").click();
    await page.getByText("The Moon crosses the line of sight.",{exact:true}).or(page.getByRole("alert")).first().waitFor();
    assert.equal(await page.getByRole("alert").count(),0);
    await button("Scene").click();
    await settled("Crossing the sky");
    await button("Chat").click();
    await button("Manage current chat").click();
    await page.getByLabel("Chat title").fill("Sky research");
    await button("Save title").click();
    await button("Open chat Sky research").waitFor();
    await button("Projects").click();
    await page.getByLabel("New project",{exact:true}).fill("Observatory");
    await button("Create project and move chat").click();
    const grant=page.getByRole("checkbox",{name:/Allow model requests/});
    await grant.waitFor();
    assert.equal(await grant.isChecked(),false);
    await button("Close").click();
    await button("Work").click();
    await page.getByText(/check project permissions/).waitFor();
    assert.equal(await button("Ask in background").count(),0);
  });
  console.log("Verified sample exit, saved scene, Work with a saved revision, sidebar rename and project isolation.");
  process.exit(0);
}
if(process.argv.includes("--desktop")){
  const greeting="Hello! What would you like to explore?";
  await launch(async({page,input,button,foreground})=>{
    page.setDefaultTimeout(90000);
    await button("Send").waitFor();
    await button("Manage current chat").waitFor();
    assert.equal(await button("Open chat New chat").count(),0);
    await page.screenshot({path:output+"/chat-home.png"});
    await input.fill("hi");await input.press("Enter");
    await page.locator(".desk-thread").getByText(greeting,{exact:true}).waitFor();
    assert.equal(await input.inputValue(),"");
    await input.fill("A private follow-up");
    assert.equal(await input.inputValue(),"A private follow-up");
    await page.screenshot({path:output+"/chat-thread.png"});
    await button("Work").click();
    await page.getByLabel("Background question").fill("Explain the eclipse.");
    await foreground();
    await button("Ask in background").click();
    await button("Cancel task").or(page.getByRole("alert")).first().waitFor();
    assert.equal(await page.getByRole("alert").count(),0);
    await page.getByLabel("Background question").fill("Another work draft");
    await button("New chat").click();
    await button("Send").waitFor();
    assert.equal(await button("Open chat New chat").count(),0);
    assert.equal(await input.inputValue(),"");
    await button("Work").click();
    await page.getByText("No background questions yet.").waitFor();
    assert.equal(await page.getByLabel("Background question").inputValue(),"");
    await button("Open chat hi").click();
    await page.getByText("The Moon crosses the line of sight.",{exact:true}).waitFor();
    assert.equal(await page.getByLabel("Background question").inputValue(),"Another work draft");
    await page.screenshot({path:output+"/work.png"});
    await button("Chat").click();
    assert.equal(await input.inputValue(),"A private follow-up");
    await button("Collapse sidebar").click();
    await button("Open sidebar").click();
    await button("Search chats").click();
    await page.getByRole("searchbox",{name:"Search chats",exact:true}).fill("would you like to explore");
    await page.locator(".chat-row").getByRole("button",{name:"Rename hi",exact:true}).waitFor();
    await page.getByRole("dialog").getByRole("button",{name:"New chat",exact:true}).waitFor({state:"hidden"});
    await button("Close").click();
    await button("Work").click();
    await page.locator(".desk-work").waitFor();
  });
  await launch(async({page,input,button})=>{
    await page.getByText("The Moon crosses the line of sight.",{exact:true}).waitFor();
    assert.equal(await page.getByLabel("Background question").inputValue(),"Another work draft");
    await button("Chat").click();
    await page.locator(".desk-thread").getByText(greeting,{exact:true}).waitFor();
    assert.equal(await input.inputValue(),"A private follow-up");
    await page.setViewportSize({width:420,height:700});
    await button("Open sidebar").click();
    await button("Collapse sidebar").click();
    assert.ok(await page.locator(".composer").evaluate(el=>el.getBoundingClientRect().right<=innerWidth));
    await page.screenshot({path:output+"/narrow-chat.png"});
    await page.setViewportSize({width:1080,height:720});
    await button("Work").click();
    await button("New work session").click();
    await page.getByText("No background questions yet.").waitFor();
    assert.equal(await page.getByLabel("Background question").inputValue(),"");
  });
  console.log("Verified Chat, Work, native background completion, separate drafts, sidebar, search, restart and narrow layout.");
  process.exit(0);
}
if(process.argv.includes("--seed-upgrade")){
  await launch(async({page,input,button,settled})=>{
    await input.fill("Upgrade fixture");await button("Save note").click();await settled("Upgrade fixture");
    const format = page.getByRole("combobox",{name:"Local format"});
    if (await format.isVisible()) await format.selectOption("flow");
    else {
      await page.keyboard.press("Control+k");
      await button("Create a local flow").click();
    }
    await input.fill("Review -> Preserve");await button("Save flow").click();await settled("Preserve");
  });
  writeFileSync(fixture,JSON.stringify({id,hashes:eventHashes(db)}));
  console.log("Seeded the previous install");process.exit(0);
}
if(process.argv.includes("--check-upgrade")){
  const manifest = process.argv[process.argv.indexOf("--check-upgrade") + 1] ?? fixture;
  const source=JSON.parse(readFileSync(manifest,"utf8"));
  assert.match(source.id,/^[0-9a-f]{32}$/);
  mkdirSync(root,{recursive:true});
  execFileSync("python",["-c",
    "import pathlib,sqlite3,sys; src=sqlite3.connect(pathlib.Path(sys.argv[1]).as_uri()+'?mode=ro',uri=True); dst=sqlite3.connect(sys.argv[2]); src.backup(dst); dst.close(); src.close()",
    join(root,"..",source.id,"scene.sqlite3"),db]);
  await launch(async({button,settled})=>{
    await settled(source.latest ?? "Preserve");await button("History").click();await settled(source.previous ?? "Upgrade fixture");
  });
  assert.equal(eventHashes(db),source.hashes);
  console.log("Verified the upgraded copy and every original event hash");process.exit(0);
}
if (process.argv.includes("--rapid-commands")) {
  await launch(async ({page, button}) => {
    for (let n = 0; n < 4; n++) {
      await page.keyboard.press("Control+k");
      await button("Chat history").click();
      await page.getByText("Current", {exact:true}).waitFor();
      await button("Close").click();
    }
  });
  console.log("Verified rapid Commands reopen retains the current chat.");
  process.exit(0);
}
if (process.argv.includes("--tasks")) {
  async function tasks(page, button) {
    await page.keyboard.press("Control+k");
    await button("Tasks").click();
  }
  await launch(async ({page, button}) => {
    page.setDefaultTimeout(100000);
    await tasks(page, button);
    await page.getByLabel("Background question").fill("Explain the eclipse.");
    await button("Ask in background").click();
    await button("Cancel task").waitFor();
    await button("Close").click();
    await page.keyboard.press("Control+n");
    await page.locator(".workspace[data-surface=chat]:not(:has(.desk-thread))").waitFor();
    await tasks(page,button);
    await page.getByText("No background questions yet.").waitFor();
    await Promise.all([
      page.locator("dialog[open]").evaluate(element => new Promise(resolve =>
        element.addEventListener("close", () => resolve(true), {once:true}))),
      button("Close").click(),
    ]);
    await page.keyboard.press("Control+k");
    await button("Chat history").click();
    await button("Explain the eclipse.").click();
    await page.getByRole("dialog").waitFor({state:"hidden"});
    await tasks(page,button);
    await page.getByText("The Moon crosses the line of sight.").waitFor();
  });
  await launch(async ({page,button}) => {
    await tasks(page,button);
    await page.getByText("The Moon crosses the line of sight.").waitFor();
    await page.getByLabel("Background question").fill("Cancel this task");
    await button("Ask in background").click();
    await button("Cancel task").click();
    await page.locator('dialog[open] [data-task="cancelled"]').waitFor();
    await button("Close").click();
    await page.locator(".rail-item[data-current=true]").getByText("Work · cancelled").waitFor();
  });
  console.log("Verified background question isolation, completion, restart and cancellation.");
  process.exit(0);
}
if (process.argv.includes("--project-replay")) {
  const sha = "a".repeat(40);
  const job = { id: 81, run_id: 19, head_sha: sha, name: "Linux",
    steps: ["Checkout", "Test"].map((name, i) => ({ name, number: i+1, status: "completed",
      conclusion: i ? "failure" : "success" })) };
  await launch(async ({page, button}) => {
    await page.keyboard.press("Control+k");
    await button("Chat history").click();
    await page.locator("summary").click();
    await page.getByLabel("New project", { exact:true }).fill("Research");
    await button("Create project and move chat").click();
    const permission = page.getByRole("checkbox", {name:/Allow model requests/});
    await permission.waitFor();
    assert.equal(await permission.isChecked(), false);
    await permission.click();
    await page.locator('input[type="checkbox"]:checked').waitFor();
    await page.locator("fieldset:enabled").waitFor();
    await button("Close").click();
    await page.keyboard.press("Control+k");
    const picker = page.waitForEvent("filechooser");
    await button("Replay GitHub Actions JSON").click();
    await (await picker).setFiles({name:"job.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(job))});
    await page.getByText("Checkout", {exact:true}).waitFor();
    await button("Play simulation").click();
    await page.getByText("Test", {exact:true}).waitFor();
    await page.locator("[data-region=cell-1-1]").click();
    await page.getByRole("button", { name:/Clear reference: Simulated .*Test .*Outcome = failure/ }).waitFor();
    await page.screenshot({path:join(output,"workflow.png")});
  });
  await launch(async ({page,button}) => {
    await page.getByText("Checkout", {exact:true}).waitFor();
    await button("Next step").click();
    await page.getByText(sha).waitFor();
    await page.keyboard.press("Control+n");
    await page.getByRole("heading",{name:"DyUI"}).waitFor();
    await page.keyboard.press("Control+k");
    await button("Chat history").click();
    await page.locator("summary").filter({hasText:"Research"}).click();
    assert.ok(await page.getByRole("checkbox", {name:/Allow model requests/}).isChecked());
  });
  console.log("Verified project creation, opt-in, inheritance and simulated job replay with selected evidence after restart.");
  process.exit(0);
}
if (process.argv.includes("--objects")) {
  async function objects(page, button) {
    await page.keyboard.press("Control+k");
    await button("Scene objects").click();
    return page.locator(".chat-row").filter({ hasText: "Orchard" });
  }
  await launch(async ({ page, button, input, settled }) => {
    for (const label of ["Orchard", "Harvest"]) {
      await input.fill(label);
      await button("Save note").click();
      await settled(label);
    }
    const row = await objects(page, button);
    await row.getByText(/Local · Event 1$/).waitFor();
    await row.getByRole("button", { name: "Compare" }).click();
    await settled("Orchard");
    assert.equal(await page.locator("article").count(), 2);
    await objects(page, button);
    await row.getByRole("button", { name: "Pin", exact: true }).click();
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await settled("Harvest");
  });
  await launch(async ({ page, button, settled }) => {
    await settled("Orchard");
    const row = await objects(page, button);
    await row.getByText(/Local · Event 1$/).waitFor();
    await row.getByRole("button", { name: "Unpin" }).click();
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await settled("Harvest");
    await objects(page, button);
    await row.getByRole("button", { name: "Dismiss" }).click();
    await page.locator("article").getByText("Orchard").waitFor({ state: "hidden" });
    await settled("Harvest");
    await objects(page, button);
    await page.getByLabel("Find an object").fill("Orch");
    await row.getByText("Dormant").waitFor();
    await row.getByRole("button", { name: "Orchard" }).click();
    await settled("Orchard");
    await button("History").click();
    await settled("Harvest");
    assert.equal(await page.locator(".node").filter({ hasText: "Orchard" }).count(), 0);
    await button("Back to latest").click();
    await settled("Orchard");
  });
  console.log("Verified comparison, pin persistence, dismissal, search, recovery, and historical visibility.");
  process.exit(0);
}
if (process.argv.includes("--csv-evidence")) {
  await launch(async ({page, input, button}) => {
    page.setDefaultTimeout(100000);
    const versions = [];
    for (const [command, amount] of [["Import CSV","-2.75"],["Refresh CSV","9.00"]]) {
      await page.keyboard.press("Control+k");
      const picker = page.waitForEvent("filechooser");
      await page.getByRole("dialog").getByRole("button",{name:command,exact:true}).click();
      await (await picker).setFiles({name:"sales.csv",mimeType:"text/csv",
        buffer:Buffer.from("Region,Net\nWest,3\nWest,"+amount+"\n")});
      await button("West · Net · "+amount).click();
      const value = "Row 2 · West · Net = "+amount;
      await button("Clear reference: "+value).waitFor();
      await input.fill("Which observation did I select?");
      if(await button("Ask Claude").count())await button("Ask Claude").click();
      else {
        await button("Response options").click();
        await page.getByLabel("Response format").selectOption("text");
        await page.keyboard.press("Escape");
        await button("Send").click();
      }
      const response=await readSceneReply(page,value+" · snapshot ");
      const version=response.match(/snapshot ([a-f0-9]{64})/);
      assert.ok(version);
      versions.push(version[1]);
    }
    assert.notEqual(versions[0],versions[1]);
    const stored = JSON.parse(execFileSync("python",["-c",
      "import sqlite3,sys,json,pathlib; db=sqlite3.connect(pathlib.Path(sys.argv[1]).as_uri()+'?mode=ro',uri=True); print(json.dumps([json.loads(r[0])['props']['dataRef']['snapshotId'] for r in db.execute('SELECT payload FROM event ORDER BY seq')]))",
      db],{encoding:"utf8"}));
    assert.deepEqual(versions,stored);
    await button("History").click();
    await page.getByRole("table").getByText("-2.75",{exact:true}).waitFor();
    if (await button("Ask Claude").count()) assert.ok(await button("Ask Claude").isDisabled());
  });
  console.log("The packaged selection tool returned the exact duplicate-label row and a distinct snapshot after refresh.");
  process.exit(0);
}
if (process.argv.includes("--data-origin")) {
  // Even identical filenames and column headers must not grant replay semantics.
  const sha="b".repeat(40);
  const contents="Actions step,Outcome,Job,Commit,Run ID,Job ID,Step number\nTest,failure,Linux,"+sha+",19,81,1";
  async function upload(page,button,command,name,mimeType,text){
    await page.keyboard.press("Control+k");
    const picker=page.waitForEvent("filechooser");
    await page.getByRole("dialog").getByRole("button",{name:command,exact:true}).click();
    await (await picker).setFiles({name,mimeType,buffer:Buffer.from(text)});
  }
  await launch(async({page,button})=>{
    await upload(page,button,"Import CSV","Simulated · job.json","text/csv",contents);
    const table=page.getByRole("table",{name:"CSV table"});
    await table.getByRole("button",{name:"failure",exact:true}).click();
    await button("Clear reference: Row 1 · Test · Outcome = failure").waitFor();
    assert.equal(await button("Play simulation").count(),0);
    await page.keyboard.press("Control+k");
    await button("Refresh CSV").waitFor();
    await button("Close").click();
    const job={id:81,run_id:19,head_sha:sha,name:"Linux",
      steps:[{name:"Test",number:1,status:"completed",conclusion:"failure"}]};
    await upload(page,button,"Replay GitHub Actions JSON","job.json","application/json",JSON.stringify(job));
    await page.locator("article .workflow [data-region=cell-0-1]").click();
    await page.getByRole("button",{name:/Clear reference: Simulated .*Test .*Outcome = failure/}).waitFor();
    await button("History").click();
    await table.waitFor();
    await button("Back to latest").click();
    await page.locator("article .workflow").waitFor();
  });
  console.log("Imported CSV and simulated workflow remain distinct through selection and history.");
  process.exit(0);
}
if (process.argv.includes("--csv")) {
  const table = page => page.getByRole("table",{name:"CSV table"});
  const upload = async (page,button,command,text) => {
    await page.keyboard.press("Control+k");
    const picker = page.waitForEvent("filechooser");
    await page.getByRole("dialog").getByRole("button",{name:command,exact:true}).click();
    await (await picker).setFiles({name:"markets.csv",mimeType:"text/csv",buffer:Buffer.from(text)});
  };
  await launch(async({page,button})=>{
    await upload(page,button,"Import CSV","A,B\n1");
    await page.getByText(/Could not import this CSV/).waitFor();
    await upload(page,button,"Import CSV","Market,Revenue,Units\r\nNorth,1.50,2\r\nNorth,-2.75,3\r\n");
    await table(page).getByRole("button",{name:"-2.75",exact:true}).click();
    await button("Clear reference: Row 2 · North · Revenue = -2.75").waitFor();
    await page.getByRole("button",{name:"North · Revenue · 1.50",exact:true}).click();
    await button("Clear reference: Row 1 · North · Revenue = 1.50").waitFor();
    await page.getByRole("combobox",{name:"Chart measure"}).selectOption("2");
    await page.getByRole("button",{name:"North · Units · 3",exact:true}).press("Enter");
    await button("Clear reference: Row 2 · North · Units = 3").waitFor();
    await upload(page,button,"Refresh CSV","Market,Revenue,Units\nNorth,16.25,2\nNorth,-8.00,3\n");
    await table(page).getByText("16.25",{exact:true}).waitFor();
    await page.getByRole("button",{name:"North · Revenue · -8.00",exact:true}).waitFor();
    await button("History").click();
    await table(page).getByText("1.50",{exact:true}).waitFor();
    await page.getByRole("button",{name:"North · Revenue · -2.75",exact:true}).waitFor();
    await button("Back to latest").click();
    await table(page).getByText("16.25",{exact:true}).waitFor();
    await page.locator('.motion-layer[data-phase="settled"]').waitFor({ state:"attached" });
    await page.screenshot({path:join(output,"csv-scene.png")});
  });
  await launch(async({page,button})=>{
    await table(page).getByText("16.25",{exact:true}).waitFor();
    await button("History").click();
    await table(page).getByText("1.50",{exact:true}).waitFor();
  });
  const events=JSON.parse(execFileSync("python",["-c",
    "import sqlite3,sys,json,pathlib; db=sqlite3.connect(pathlib.Path(sys.argv[1]).as_uri()+'?mode=ro',uri=True); print(json.dumps([json.loads(x[0]) for x in db.execute('SELECT payload FROM event ORDER BY seq')]))",db],{encoding:"utf8"}));
  assert.deepEqual(events.map(e=>e.type),["spawn","update"]);
  assert.equal(events[0].id,events[1].id);
  assert.equal(events[0].props.dataRef.locator,events[1].props.dataRef.locator);
  assert.notEqual(events[0].props.dataRef.snapshotId,events[1].props.dataRef.snapshotId);
  console.log("Passed installed picker, cell and bar selection, column switching, refresh by identity, frozen history, restart.");
  process.exit(0);
}
if(process.argv.includes("--gemini-settings")){
  const provider=page=>page.getByRole("combobox",{name:"Provider",exact:true});
  const model=page=>page.getByLabel("Model ID",{exact:true});
  const key=page=>page.getByLabel("Provider API key",{exact:true});
  await launch(async({page,button})=>{
    await page.keyboard.press("Control+,");
    await provider(page).selectOption("gemini");
    assert.equal(await model(page).inputValue(),"gemini-3.8-flash");
    assert.equal(await page.getByLabel("API endpoint",{exact:true}).count(),0);
    await model(page).fill("models/gemini-test");
    assert.ok(await button("Save settings").isDisabled());
    await key(page).fill("fixture-only");
    await button("Save settings").click();
    await page.getByText(/Settings saved/).waitFor();
    assert.equal(await model(page).inputValue(),"gemini-test");
    assert.equal(await key(page).inputValue(),"");
  });
  await launch(async({page,button})=>{
    await page.keyboard.press("Control+,");
    await page.getByText(/Use a Gemini API key/).waitFor();
    assert.equal(await provider(page).inputValue(),"gemini");
    assert.equal(await model(page).inputValue(),"gemini-test");
    assert.equal(await key(page).inputValue(),"");
    await page.screenshot({path:output+"/gemini-settings.png"});
    await provider(page).selectOption("groq");
    await button("GPT-OSS 120B").click();
    assert.ok(await button("Save settings").isDisabled());
    await provider(page).selectOption("custom-chat");
    await page.getByLabel("API endpoint",{exact:true}).fill("https://generativelanguage.googleapis.com/v1beta/openai/");
    await model(page).fill("google/gemini-test2");
    await key(page).fill("fixture-only");
    await button("Save settings").click();
    await page.getByText(/Settings saved/).waitFor();
    assert.equal(await provider(page).inputValue(),"gemini");
    assert.equal(await model(page).inputValue(),"gemini-test2");
    await button("Disconnect").click();await button("Remove key").click();
    await page.getByText(/Provider disconnected/).waitFor();
  });
  console.log("Gemini preset, migration, restart and key isolation passed.");
  process.exit(0);
}

if(process.argv.includes("--provider-settings")){
  await launch(async({page,button})=>{
    await page.keyboard.press("Control+,");
    await page.getByRole("combobox",{name:"Provider",exact:true}).selectOption("groq");
    await button("Qwen 3.8 27B").click();
    assert.equal(await page.getByLabel("Model ID",{exact:true}).inputValue(),"qwen/qwen3.8-27b");
    await button("GPT-OSS 120B").click();
    assert.equal(await page.getByLabel("Model ID",{exact:true}).inputValue(),"openai/gpt-oss-120b");
    await page.getByLabel("Provider API key",{exact:true}).fill("gsk_offline_example_only");
    await button("Save settings").click();await page.getByText(/Settings saved/).waitFor();
    assert.equal(await page.getByLabel("Provider API key",{exact:true}).inputValue(),"");
  });
  await launch(async({page,button})=>{
    await page.keyboard.press("Control+,");
    await page.waitForFunction(()=>document.querySelector('input[placeholder^="Exact model ID"]')?.value==="openai/gpt-oss-120b");
    await page.getByRole("combobox",{name:"Provider",exact:true}).selectOption("custom-chat");
    await page.getByLabel("API endpoint",{exact:true}).fill("https://example.org/v1/chat/completions");
    await page.getByLabel("Model ID",{exact:true}).fill("qwen/qwen3.8-27b");
    assert.ok(await button("Save settings").isDisabled());
    await page.getByLabel("Provider API key",{exact:true}).fill("offline_custom_provider_key");
    await button("Save settings").click();await page.getByText(/Settings saved/).waitFor();
    await page.getByLabel("Model ID",{exact:true}).fill("whisper-large-v3");
    await button("Save settings").click();await page.getByText(/Settings saved/).waitFor();
    await page.getByText(/serves audio or moderation/).waitFor();
    await button("Disconnect").click();await button("Remove key").click();
    await page.getByText(/Provider disconnected/).waitFor();
  });
  console.log("Passed installed provider selection, exact model ID persistence, credential isolation and specialist model notice.");
  process.exit(0);
}
const notes = ["Morning walk by the river", "Pack a sketchbook for Saturday", "Meet at the footbridge at nine"];
const keyboardRedirect = process.argv.includes("--keyboard-redirect");
const redirect = keyboardRedirect || process.argv.includes("--redirect");
if (redirect || process.argv.includes("--interrupt")) {
  await launch(async({page,input,button,settled})=>{
    page.setDefaultTimeout(120000);
    await button("Send").waitFor();
    if (keyboardRedirect) {
      await page.emulateMedia({reducedMotion:"reduce"});
    } else if (redirect) {
      await page.emulateMedia({reducedMotion:"no-preference"});
      await page.evaluate(() => {
        document.addEventListener("click", event => {
          if (event.isTrusted && event.target.closest('[data-region="step-1"]')) {
            window.pointedPhase = event.target.closest(".motion-layer")?.dataset.phase;
          }
        }, {capture:true});
      });
    }
    await input.fill("Explain a pipeline and pause at the first beat.");await input.press("Enter");
    if (keyboardRedirect) {
      await settled("Run tests");
      await page.locator('article [data-region="step-1"]').press("Enter");
    } else if (redirect) {
      const point = await page.waitForFunction(() => {
        const stage = document.querySelector('.motion-layer[data-phase="started"] article [data-region="step-1"]');
        if (!stage || +stage.closest(".moving").style.opacity < 0.6 || +stage.closest("article").style.opacity < 0.6) return;
        const rect = stage.getBoundingClientRect();
        const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
        if (stage.contains(document.elementFromPoint(x, y))) return {x, y};
      });
      const {x, y} = await point.jsonValue();
      await page.mouse.click(x, y);
      assert.equal(await page.evaluate(() => window.pointedPhase), "started", "The pointer must hit during motion");
    }
    if (redirect) {
      await button("Clear reference: Run tests").waitFor();
      console.log("Selected Run tests", keyboardRedirect ? "by keyboard with reduced motion" : "with the pointer during motion");
      await input.fill("Why can the second stage fail?");
      await button("Send").click();
      await settled("Inspect assertion");
      await readSceneReply(page,"Updated the existing stage.");
      console.log("Received the follow-up about the selected stage");
    } else {
      await settled("Run tests");
      await button("Pause explanation").click();
      await page.getByText("Beat 1 of 1").waitFor();
    }
  });
  await launch(async({page,button,settled})=>{
    page.setDefaultTimeout(120000);
    if (keyboardRedirect) await page.emulateMedia({reducedMotion:"reduce"});
    await page.getByText("Beat 1 of 1").waitFor();
    if (redirect) await page.getByLabel("Held selection").filter({hasText:"Run tests"}).waitFor();
    await settled("Run tests");
    if (redirect) {
      await page.locator('article [data-region="step-1"][aria-current="true"]').waitFor();
      await page.screenshot({path:join(output,"held-stage.png")});
      console.log("Reopened the held stage and matched its highlighted region");
    }
    if (keyboardRedirect) await button("Continue generating").press("Enter");
    else await button("Continue generating").click();
    await settled("A failed assertion stops the test job.");
    await readSceneReply(page,"A failed assertion stops the test job.");
    if (keyboardRedirect) {
      await page.getByRole("region", {name:"Scene", exact:true}).press("ArrowLeft");
      await page.getByText("Beat 1 of 2").waitFor();
      await settled("Run tests");
      await page.getByRole("region", {name:"Scene", exact:true}).press("ArrowRight");
      await page.getByText("Beat 2 of 2").waitFor();
      await settled("A failed assertion stops the test job.");
    }
  });
  const receipts = JSON.parse(execFileSync("python", ["-c",
    "import json,pathlib,sqlite3,sys; db=sqlite3.connect(pathlib.Path(sys.argv[1]).as_uri()+'?mode=ro',uri=True); print(json.dumps(db.execute('SELECT turn_id, beat_no FROM batch_receipt ORDER BY first_seq').fetchall()))",
    db], {encoding:"utf8"}));
  const original = receipts[0][0];
  if (redirect) {
    assert.equal(receipts.length, 3);
    assert.notEqual(receipts[1][0], original);
    assert.equal(receipts[1][1], 1);
  } else {
    assert.equal(receipts.length, 2);
  }
  assert.deepEqual([receipts[0], receipts.at(-1)], [[original, 1], [original, 2]]);
  console.log("Resumed an unfinished logical turn at beat two after an installed-app restart");
  process.exit(0);
}
if(process.argv.includes("--explore")){
  assert.ok(isolated,"Use the offline test build");
  const path=page=>page.getByRole("navigation",{name:"Exploration path"});
  const write=async ({page,input,button,settled},title)=>{
    await page.keyboard.press("Control+k");
    await button("Write a local note").click();
    await input.fill(title);
    await button("Save note").click();
    await settled(title);
    await button("Explore").waitFor();
  };
  await launch(async ui=>{
    const {page,button,input}=ui;
    page.setDefaultTimeout(65000);
    for(const [n,title] of ["CPU","Cache","SRAM"].entries()){
      await write(ui,title);
      await input.fill("Draft for "+title);
      if(n===2)break;
      await button("Explore").click();
      await page.locator(".desk-thread").getByText(new RegExp("Selected detail: "+title)).waitFor();
      assert.equal(await input.inputValue(),"");
    }
    await page.screenshot({path:output+"/exploration.png"});
    await page.waitForTimeout(400);
  });
  await launch(async ({page,button,input,settled})=>{
    page.setDefaultTimeout(65000);
    await settled("SRAM");
    const nav=path(page);
    assert.equal(await nav.locator(".explore-trail button").count(),2);
    assert.equal(await input.inputValue(),"Draft for SRAM");
    await nav.locator(".explore-trail button").first().click();
    await settled("CPU");
    assert.equal(await input.inputValue(),"Draft for CPU");
    for(const title of ["Cache","SRAM"]){
      await page.getByLabel("Reopen exploration").selectOption({index:1});
      await settled(title);
      assert.equal(await input.inputValue(),"Draft for "+title);
    }
    await nav.locator(".branch-back").click();
    await settled("Cache");
    await button("Explore").click();
    await page.locator(".desk-thread").getByText(/Selected detail: Cache/).waitFor();
    await write({page,button,input,settled},"Associativity");
    await nav.locator(".branch-back").click();
    await settled("Cache");
    assert.equal(await nav.locator("option").count(),3);
  });
  console.log("CPU → Cache → SRAM, restart, drafts, breadcrumb jump, branch reopening and sibling isolation passed");
  process.exit(0);
}

if(process.argv.includes("--living")){
  const ready=async (page,title)=>{
    await page.locator("article .live-stage").filter({hasText:title}).waitFor();
    await page.locator('.motion-layer[data-phase="settled"]').waitFor({state:"attached"});
  };
  await launch(async ({page,button,input})=>{
    page.setDefaultTimeout(90000);
    await button("Send").waitFor();
    await input.fill("Garden exchange");
    await input.press("Enter");
    await readSceneReply(page,/Garden ready/);
    await ready(page,"A growing garden");
    await page.getByRole("group",{name:"Cinematic playback"}).waitFor();
    assert.equal(await page.locator(".stage-play").count(),1);
    await button("Cue 2").click();
    assert.equal(await page.locator("article .stage-actor").count(),6);
    await page.screenshot({path:output+"/garden.png"});
    await button("Roots").press("Enter");
    await page.getByRole("button",{name:/Clear reference:.*Roots/}).waitFor({timeout:10000});
    await input.fill("Magnify the roots");
    await input.press("Enter");
    await ready(page,"Roots in detail");
    await readSceneReply(page);
    await button("History").click();
    await ready(page,"A growing garden");
    assert.equal(await page.locator(".cinematic").count(),0);
    await button("Back to latest").click();
    await ready(page,"Roots in detail");
    await button("Cue 4").click();
    await page.locator(".cinematic-caption").getByText("Fine root hairs increase the absorbing surface.",{exact:true}).waitFor();
  });
  await launch(async ({page,button})=>{
    page.setDefaultTimeout(30000);
    await button("Back to current scene").click();
    await ready(page,"Roots in detail");
    assert.equal(await page.locator("article .live-stage").getAttribute("data-cue"),"3");
    await page.keyboard.press("Control+k");
    await button("Follow a live payment").click();
    await ready(page,"A payment in motion");
    await button("Cue 3").click();
    await page.screenshot({path:output+"/payment.png"});
    await button("Close sample").click();
    await ready(page,"Roots in detail");
    await page.keyboard.press("Control+k");
    await button("Watch a solar eclipse").click();
    await ready(page,"When the Sun disappears");
    await button("Cue 2").click();
    await page.locator("article .panorama").waitFor();
    await page.screenshot({path:output+"/eclipse.png"});
  });
  console.log("Installed timeline, actor grounding, scoped update, history, restart and local example passed");
  process.exit(0);
}

if(process.argv.includes("--diagrams")){
  async function ready(page,title) {
    await page.locator("article .technical").filter({hasText:title}).locator("img").waitFor();
    await page.locator('.motion-layer[data-phase="settled"]').waitFor({state:"attached"});
  }
  await launch(async ({page,button,input})=>{
    page.setDefaultTimeout(120000);
    await button("Send").waitFor();
    await input.fill("Draw a shop schema");
    await input.press("Enter");
    await readSceneReply(page,/Schema ready/);
    await ready(page,"Shop schema");
    await page.locator("button.related .tech-image img").waitFor({timeout:12000});
    assert.equal(await page.locator(".node .technical").count(),2);
    await page.screenshot({path:output+"/diagrams.png"});
    await button("CUSTOMER").first().click();
    await page.getByRole("button",{name:/Clear reference:.*CUSTOMER/}).waitFor({timeout:10000});
    await input.fill("Add shipping to this diagram");
    await input.press("Enter");
    await ready(page,"Shipping model");
    await readSceneReply(page);
    await button("History").click();
    await ready(page,"Shop schema");
    await button("Back to latest").click();
    await ready(page,"Shipping model");
  });
  await launch(async ({page,button,input})=>{
    page.setDefaultTimeout(30000);
    await button("Back to current scene").click();
    await ready(page,"Shipping model");
    await page.keyboard.press("Control+k");
    await button("Edit this diagram").click();
    const source=page.getByLabel("Mermaid source");
    assert.match(await source.inputValue(),/SHIPMENT/);
    await page.getByLabel("Diagram title").fill("Revised shop schema");
    await button("Save changes").click();
    await ready(page,"Revised shop schema");
    assert.equal(await page.locator(".node .technical").count(),2);
    await input.fill("Preserve this draft");
    await page.keyboard.press("Control+k");
    await button("Create a Mermaid diagram").click();
    await button("Service architecture").click();
    await button("Add to scene").click();
    await ready(page,"Service architecture");
    assert.equal(await input.inputValue(),"Preserve this draft");
    assert.equal(await page.locator(".node .technical").count(),3);
    await page.screenshot({path:output+"/architecture.png"});
  });
  await launch(async ({page})=>{
    await ready(page,"Service architecture");
    await page.locator(".node .technical").filter({hasText:"Revised shop schema"}).locator("img").waitFor();
    assert.equal(await page.locator(".node .technical").count(),3);
  });
  console.log("Installed Mermaid turn, label selection, scoped revision, history, restart, local edit and creation passed");
  process.exit(0);
}

if(process.argv.includes("--freeform")){
  const stable=async page=>{
    await page.bringToFront();
    await page.waitForFunction(async ()=>{
      const layer=document.querySelector(".motion-layer");
      const generation=layer?.dataset.generation;
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      return document.hasFocus() && layer && !layer.inert && layer.dataset.phase==="settled" &&
        layer.dataset.generation===generation && document.querySelectorAll(".node .drawing").length===3;
    },undefined,{timeout:20000});
  };
  await launch(async ({page,input,button})=>{
    page.setDefaultTimeout(120000);
    await button("Send").waitFor();
    await input.fill("Show a custom constellation");
    await input.press("Enter");
    await readSceneReply(page,/constellation/);
    await stable(page);
    assert.equal(await page.locator(".threads g").count(),2);
    await page.screenshot({path:output+"/custom.png"});
    await page.locator(".node .drawing").filter({hasText:"Blue star"}).click();
    await page.getByRole("button",{name:/Clear reference: Blue star/}).waitFor({timeout:12000});
    // Send immediately while the selected drawing moves and the composer resizes.
    await input.fill("Change the star to gold");
    await input.press("Enter");
    const golden=page.locator(".node .drawing").filter({hasText:"Golden star"});
    await golden.or(page.locator(".agent-answer").filter({hasNotText:"constellation"})).first().waitFor();
    assert.ok(await golden.count(),await page.locator("body").innerText());
    await readSceneReply(page,"constellation");
    await stable(page);
    await button("History").click();
    await page.locator(".node .drawing").filter({hasText:"Blue star"}).waitFor({timeout:15000});
    await button("Back to latest").click();
    await page.locator(".node .drawing").filter({hasText:"Golden star"}).waitFor({timeout:15000});
  });
  await launch(async ({page,button})=>{
    // Restart resumes the interrupted explanation. Its held beat predates
    // the follow-up. Returning to the head must recover the edited drawing.
    await page.getByLabel("Held selection").filter({hasText:"Blue star"}).waitFor();
    await page.locator(".node .drawing").filter({hasText:"Blue star"}).waitFor();
    await button("Back to current scene").click();
    await page.locator(".node .drawing").filter({hasText:"Golden star"}).waitFor();
    await stable(page);
    assert.equal(await page.locator(".node .drawing").filter({hasText:"Golden star"}).count(),1);
    assert.equal(await page.locator(".threads g").count(),2);
  });
  console.log("Custom SDK drawings, selection, update, history and restart passed");
  process.exit(0);
}

if(process.argv.includes("--stories")){
  await launch(async ({page,input,button})=>{
    page.setDefaultTimeout(150000);
    await button("Send").waitFor();
    await input.fill("Show the illustrated water cycle");
    await input.press("Enter");
    await readSceneReply(page,/water returns/);
    await page.locator('article [data-story="cycle"]').waitFor();
    assert.equal(await page.locator("article .illustration").count(),4);
    await page.locator('.motion-layer[data-phase="settled"]').waitFor({state:"attached"});
    // The answer changes composer height, which can trigger a fresh plan.
    // Focus a real stage on the final frame before sending the key.
    await page.bringToFront();
    const stage = page.locator('article [data-region="step-1"]');
    await page.waitForFunction(async () => {
      const layer = document.querySelector(".motion-layer");
      const generation = layer.dataset.generation;
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      return document.hasFocus() && !layer.inert && layer.dataset.phase==="settled" &&
        layer.dataset.generation===generation && !document.querySelector('nav[inert]');
    },undefined,{timeout:20000});
    await stage.focus();
    assert.ok(await stage.evaluate(el=>el===document.activeElement));
    await page.keyboard.press("Enter");
    await page.getByRole("button",{name:/Clear reference: Condensation/}).waitFor({timeout:10000});
    await page.screenshot({path:output+"/story-selected.png"});
  });
  await launch(async ({page})=>{
    await page.locator('article [data-story="cycle"]').waitFor();
    await page.locator('.motion-layer[data-phase="settled"]').waitFor({state:"attached"});
    await page.getByLabel("Held selection").filter({hasText:"Condensation"}).waitFor();
    await page.locator('article [data-region="step-1"][aria-current=true]').waitFor();
    await page.locator('article [data-region="step-2"] svg').click();
    await page.getByLabel("Held selection").filter({hasText:"Rainfall"}).waitFor();
    await page.locator('article [data-region="step-2"][aria-current=true]').waitFor();
  });
  console.log("Illustrated SDK turn, keyboard and pointer grounding and restart passed");
  process.exit(0);
}

if(process.argv.includes("--greeting")){
  const greeting = "Hello! What would you like to explore?";
  await launch(async ({page, input, button}) => {
    await button("Send").waitFor();
    await input.fill("hi");
    await input.press("Enter");
    const answer = page.locator(".agent-answer");
    await answer.waitFor({timeout:120000});
    assert.ok((await answer.innerText()).includes(greeting));
    assert.equal(await input.inputValue(), "");
    assert.equal(await page.locator("article").count(), 0);
    await page.waitForTimeout(600);
  });
  await launch(async ({page,input,button}) => {
    assert.equal(await input.inputValue(), "");
    await page.keyboard.press("Control+k");
    await button("Chat history").click();
    await page.locator("p").filter({hasText:greeting}).waitFor();
    await page.locator("p").filter({hasText:/You\s*hi$/}).waitFor();
  });
  console.log("Plain greeting persisted across restart without a scene mutation");
  process.exit(0);
}

if(process.argv.includes("--scene-turns")){
  await launch(async({page,input,button,settled})=>{
    page.setDefaultTimeout(120000);
    page.on("console",message=>{if(message.type()==="error")console.error("WebView error",message.text());});
    await page.evaluate(()=>{
      window.fixtureFrames=[];
      document.addEventListener("dyui:presentation",event=>{
        if(event.detail.phase==="settled"){
          window.fixtureFrames.push(document.querySelector("article")?.innerText ?? "");
        }
      });
      const observer=new MutationObserver(()=>{
        const message=document.querySelector(".agent-answer")?.textContent;
        const current=document.querySelector('article')?.getAttribute("aria-label");
        const state=[message,current].filter(Boolean).join(" | ");
        if(state && state!==window.lastSceneTestState){
          window.lastSceneTestState=state;console.info("Scene fixture",state);
        }
      });
      observer.observe(document.body,{subtree:true,childList:true,characterData:true});
    });
    page.on("console",message=>{if(message.text().startsWith("Scene fixture"))console.log(message.text());});
    const prompt = async text => {
      // Native admission requires the selected window and a measured display.
      await page.bringToFront();
      await input.fill(text);
      await page.waitForFunction(() => document.hasFocus() && !document.hidden &&
        document.activeElement?.getAttribute("aria-label") === "Scene input" &&
        document.querySelector("form .submit:enabled"));
      console.log("Submitting fixture prompt",text);
      await input.press("Enter");
    };
    await button("Send").waitFor();
    await prompt("Show what happens between pushing a commit and seeing a failed test.");
    await settled("A failed assertion stops the test job.");
    await readSceneReply(page,"A failed assertion stops the test job.");
    assert.ok(await page.evaluate(()=>window.fixtureFrames.some(text=>text.includes("Run tests"))));
    await button("Next item").click();await settled("Run tests");
    await page.locator('article [data-region="step-1"]').click();
    await button("Clear reference: Run tests").waitFor();
    await prompt("Why can the second stage fail?");
    await settled("Inspect assertion");
    await readSceneReply(page,"Updated the existing stage.");
    await button("Resume explanation").click();
    await page.getByRole("navigation",{name:"Explanation playback"}).waitFor();
    await button("Previous beat").click();
    await settled("Run tests");
    await page.getByText("Beat 1 of 2").waitFor();
    await button("Inspect scene").click();
    await settled("Inspect assertion");
    await page.keyboard.press("Control+n");
    await page.getByRole("heading",{name:"DyUI",exact:true}).waitFor();
    await button("Send").waitFor();
    await prompt("Show how an eclipse unfolds.");
    await settled("The Moon crosses the line of sight.");
    assert.ok(await page.evaluate(()=>window.fixtureFrames.some(text=>text.includes("Alignment"))));
    await readSceneReply(page);
  });
  await launch(async({page,button,settled})=>{
    await settled("The Moon crosses the line of sight.");
    await page.keyboard.press("Control+k");await button("Chat history").click();
    await page.getByRole("button",{name:/^Show what happens between pushing/}).first().click();
    await page.getByText("Beat 1 of 2").waitFor();
    await settled("Run tests");
    await button("Back to current scene").click();
    await settled("Inspect assertion");
  });
  const rows=JSON.parse(execFileSync("python",["-c",
    "import sqlite3,sys,pathlib,json; db=sqlite3.connect(pathlib.Path(sys.argv[1]).as_uri()+'?mode=ro',uri=True); print(json.dumps([(sid,kind,json.loads(payload)['id']) for sid,kind,payload in db.execute('SELECT session_id,type,payload FROM event ORDER BY session_id,seq')]))",db],{encoding:"utf8"}));
  const update=rows.find(([,kind])=>kind==="update");
  assert.ok(update);
  const pipeline=rows.filter(([id])=>id===update[0]);
  assert.deepEqual(pipeline.map(([,kind])=>kind),["spawn","spawn","update"]);
  assert.equal(update[2],pipeline[0][2],"The selected flow must keep its original identity");
  assert.equal(rows.filter(([id])=>id!==update[0]).length,2);
  console.log("Installed SDK fixture passed two progressive explanations, an in-place update and chat recovery");
  process.exit(0);
}
await launch(async ({ page, input, button, settled }) => {
  await page.screenshot({path:output + "/welcome.png"});
  await page.keyboard.press("Control+,");
  await page.getByText("Offline", { exact: true }).waitFor();
  await button("Display").click();
  await page.getByRole("button",{name:/Current$/}).waitFor();
  await button("Models").click();
  await page.locator("dialog[open]").screenshot({ path: output + "/settings.png" });
  assert.ok(await button("Save settings").isDisabled());
  await button("Close settings").click();
  assert.equal(await button("Ask Claude").count(), 0);
  assert.equal(await button("Save note").isDisabled(), true);
  for (const [index, text] of notes.entries()) {
    await input.fill(text);
    if (index === 1) await input.press("Enter");
    else await button("Save note").click();
    await settled(text);
    assert.equal(await input.inputValue(), "");
    assert.equal(await button("History").isDisabled(), index === 0);
    console.log("Saved and displayed note", index + 1);
  }
  await page.screenshot({path:output + "/saved.png"});
  await page.keyboard.press("Control+,");
  const key = page.getByLabel("Anthropic API key", { exact: true });
  const model = page.getByRole("combobox", { name: "Model" });
  assert.equal(await key.getAttribute("type"), "password");
  await key.fill("invalid");
  await button("Save settings").click();
  await page.locator("dialog").getByRole("alert").waitFor();
  await key.fill("sk-ant-offline-fixture-only");
  await button("Save settings").click();
  await page.getByText(/Settings saved/).waitFor();
  assert.equal(await key.inputValue(), "");
  await model.selectOption("claude-haiku-5-5");
  await button("Save settings").click();
  await page.getByText(/Settings saved/).waitFor();
  await page.locator("dialog[open]").screenshot({ path: output + "/configured.png" });
  await button("Close settings").click();
  await button("Ask Claude").waitFor();
  console.log("Saved a disposable credential and changed models without supplying a second key");
});
await launch(async ({ page, input, button, settled }) => {
  await settled(notes[2]);
  await button("Ask Claude").waitFor();
  await page.keyboard.press("Control+,");
  await page.getByText("Configured", { exact: true }).waitFor();
  assert.equal(await page.getByLabel("Anthropic API key", { exact: true }).inputValue(), "");
  assert.equal(await page.getByRole("combobox", { name: "Model" }).inputValue(), "claude-haiku-5-5");
  await button("Disconnect").click();
  await button("Cancel").click();
  await button("Disconnect").click();
  await button("Remove key").click();
  await page.getByText(/Provider disconnected/).waitFor();
  await button("Close settings").click();
  assert.equal(await button("Ask Claude").count(), 0);
  await settled(notes[2]);
  console.log("Verified settings after restart and disconnected without losing notes");
  await input.fill("Keep this draft");
  await button("History").click();
  await settled(notes[1]);
  assert.equal(await input.count(), 0);
  await page.getByRole("slider").press("Home");
  await settled(notes[0]);
  await page.screenshot({path:output + "/history.png"});
  await button("Back to latest").click();
  await settled(notes[2]);
  assert.equal(await input.inputValue(), "Keep this draft");
  await button("Next item").click();
  await settled(notes[1]);
  await input.fill("");
  console.log("Reopened saved notes, visited two historical versions and returned with the draft intact");
  await button("Commands").click();
  await button("Create a local flow").click();
  await input.fill("Build -> Test -> Deploy");
  await button("Save flow").click();
  await settled("Test");
  assert.ok(await button("Save note").isDisabled());
  await page.screenshot({path:output + "/flow.png"});
  await page.locator('article [data-region="step-1"]').click();
  await button("Clear reference: Test").waitFor();
  await input.fill("Review the test report");
  await button("Save note").click();
  await settled("Review the test report");
});
await launch(async ({ page, button, settled }) => {
  await settled("Review the test report");
  await button("History").click();
  await settled("Test");
  assert.equal(await page.locator("article .flow-row").count(), 3);
  assert.equal(await page.locator("article").getByRole("button").count(), 0);
  await button("Back to latest").click();
  await settled("Review the test report");
  await button("Next item").click();
  await settled("Test");
  await page.locator('article [data-region="step-2"]').press("Enter");
  await button("Clear reference: Deploy").waitFor();
  console.log("Verified persisted diagram, historical replay and keyboard selection after restart");
});
await launch(async ({page,input,button,settled})=>{
  await settled("Review the test report");
  await input.fill("Continue from the pipeline");
  await page.keyboard.press("Control+n");
  await page.getByRole("heading",{name:"DyUI"}).waitFor();
  assert.equal(await input.inputValue(),"");
  await input.fill("Moon alignment");
  await button("Save note").click();
  await settled("Moon alignment");
  await input.fill("Compare a lunar eclipse");
  await page.keyboard.press("Control+k"); await button("Chat history").click();
  const current=page.locator(".chat-row").filter({hasText:"Moon alignment"});
  await current.getByRole("button",{name:"Rename Moon alignment"}).click();
  await page.getByLabel("Chat title").fill("Eclipses");
  await button("Save title").click();
  await page.locator(".chat-row").filter({hasText:"Eclipses"}).getByRole("button",{name:"Archive",exact:true}).click();
  await settled("Review the test report");
  assert.equal(await input.inputValue(),"Continue from the pipeline");
  await page.keyboard.press("Control+k"); await button("Chat history").click();
  await page.getByLabel("Search chats").fill("Eclipses");
  await button("Restore").click();
  await button("Eclipses").click();
  await settled("Moon alignment");
  assert.equal(await input.inputValue(),"Compare a lunar eclipse");
});
await launch(async ({page,input,button,settled})=>{
  await settled("Moon alignment");
  assert.equal(await input.inputValue(),"Compare a lunar eclipse");
  await page.keyboard.press("Control+k"); await button("Chat history").click();
  await page.getByRole("dialog").locator("p").filter({hasText:"Moon alignment"}).waitFor();
  assert.equal(await page.getByRole("dialog").locator("p").filter({hasText:"sketchbook"}).count(),0);
  console.log("Recovered two independent chats, drafts and transcripts across archive, restore and restart");
});
console.log("Installed DyUI offline test passed");
