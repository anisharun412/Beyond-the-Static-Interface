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
const exe = join(process.env.LOCALAPPDATA, "DyUI", "dyui-desktop.exe");
const id = randomUUID().replaceAll("-", "");
const root = join(process.env.LOCALAPPDATA, "dev.dyui.desktop", "test-profiles", id);
const db = join(root, "scene.sqlite3");
assert.ok(existsSync(exe) && !existsSync(root));
const output = "target/installed-test";
mkdirSync(output, { recursive: true });
console.log("Testing", exe, "with disposable profile", id);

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
  if(process.argv.includes("--scene-turns"))env.DYUI_OFFLINE_SCENE_SMOKE="1";
  const child = spawn(exe, [], { env, windowsHide: false, stdio: "ignore" });
  let browser, page;
  try {
    const endpoint = "http://127.0.0.1:" + port;
    for (let n = 0; n < 240; n++) {
      assert.equal(child.exitCode, null, "DyUI exited early. Close any other instance before testing.");
      if (existsSync(db) && (await fetch(endpoint + "/json/version").catch(() => null))?.ok) break;
      await delay(250);
    }
    assert.ok(existsSync(db), "Isolated profile missing. Refusing to enter test notes.");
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
    const input = page.getByRole("textbox", { name: "Scene input" });
    const button = name => page.getByRole("button", { name, exact: true });
    const settled = async text => {
      await page.locator("article").getByText(text, { exact: true }).waitFor();
      await page.locator('.motion-layer[data-phase="settled"]').waitFor({state:"attached"});
    };
    await input.waitFor();
    await button("Settings").waitFor();
    await run({ page, input, button, settled });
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
        "$p=Get-Process -Id " + child.pid + " -ErrorAction SilentlyContinue; if ($p) { $null=$p.CloseMainWindow() }"],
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
if(process.argv.includes("--seed-upgrade")){
  await launch(async({page,input,button,settled})=>{
    await input.fill("Upgrade fixture");await button("Save note").click();await settled("Upgrade fixture");
    await page.getByRole("combobox",{name:"Local format"}).selectOption("flow");
    await input.fill("Review -> Preserve");await button("Save flow").click();await settled("Preserve");
  });
  writeFileSync(fixture,JSON.stringify({id,hashes:eventHashes(db)}));
  console.log("Seeded the previous install");process.exit(0);
}
if(process.argv.includes("--check-upgrade")){
  const source=JSON.parse(readFileSync(fixture,"utf8"));
  assert.match(source.id,/^[0-9a-f]{32}$/);
  mkdirSync(root,{recursive:true});
  execFileSync("python",["-c",
    "import pathlib,sqlite3,sys; src=sqlite3.connect(pathlib.Path(sys.argv[1]).as_uri()+'?mode=ro',uri=True); dst=sqlite3.connect(sys.argv[2]); src.backup(dst); dst.close(); src.close()",
    join(root,"..",source.id,"scene.sqlite3"),db]);
  await launch(async({button,settled})=>{
    await settled("Preserve");await button("History").click();await settled("Upgrade fixture");
  });
  assert.equal(eventHashes(db),source.hashes);
  console.log("Verified the upgraded copy and every original event hash");process.exit(0);
}
const notes = ["Morning walk by the river", "Pack a sketchbook for Saturday", "Meet at the footbridge at nine"];
if(process.argv.includes("--scene-turns")){
  await launch(async({page,input,button,settled})=>{
    page.setDefaultTimeout(120000);
    page.on("console",message=>{if(message.type()==="error")console.error("WebView error",message.text());});
    await page.evaluate(()=>{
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
    const prompt=async text=>{console.log("Submitting fixture prompt",text);await input.fill(text);await input.press("Enter");};
    await button("Send").waitFor();
    await prompt("Show what happens between pushing a commit and seeing a failed test.");
    await settled("Run tests");
    await settled("A failed assertion stops the test job.");
    await page.getByLabel("Claude response").waitFor();
    await button("Next item").click();await settled("Run tests");
    await page.locator('article [data-region="step-1"]').click();
    await button("Clear reference: Run tests").waitFor();
    await prompt("Why can the second stage fail?");
    await settled("Inspect assertion");
    await page.getByText("Updated the existing stage.",{exact:false}).waitFor();
    await page.keyboard.press("Control+n");
    await page.getByRole("heading",{name:"DyUI",exact:true}).waitFor();
    await button("Send").waitFor();
    await prompt("Show how an eclipse unfolds.");
    await settled("Alignment");await settled("The Moon crosses the line of sight.");
    await page.getByLabel("Claude response").waitFor();
  });
  await launch(async({page,button,settled})=>{
    await settled("The Moon crosses the line of sight.");
    await page.keyboard.press("Control+k");await button("Chat history").click();
    await page.getByRole("button",{name:/^Show what happens between pushing/}).first().click();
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
  await button("Claude").click();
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
  await page.getByText(/Claude disconnected/).waitFor();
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
