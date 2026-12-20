// Opt-in Windows trial. No provider credentials, prompts from the local
// profile, provider bodies or screenshots are written to the study record.
import {chromium} from "playwright-core";
import {createServer} from "node:net";
import {spawn,execFileSync} from "node:child_process";
import {setTimeout as sleep} from "node:timers/promises";
import {randomUUID} from "node:crypto";
import {join} from "node:path";
import {mkdirSync,writeFileSync} from "node:fs";
import {questions,variants,graphScore,coolingScore} from "./score.mjs";

const [flag,task,variant]=process.argv.slice(2);
if(process.platform!=="win32" || flag!=="--live" || !Object.hasOwn(questions,task) || !variants.includes(variant))
  throw Error("Usage on Windows: node tools/evaluation/src/installed.mjs --live graph|cooling original|director|delegated");
const ps=command=>execFileSync("powershell.exe",["-NoProfile","-Command",command],
  {windowsHide:true,encoding:"utf8"}).trim();
const version=ps('if(Get-Process dyui-desktop -ErrorAction SilentlyContinue){exit 1}; (Get-Item "$env:LOCALAPPDATA\\DyUI\\dyui-desktop.exe").VersionInfo.ProductVersion');
if(!/^\d+\.\d+\.\d+$/.test(version))throw Error("No versioned installation");
const base=process.env.LOCALAPPDATA;
const server=createServer();
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const port=server.address().port;
await new Promise(resolve=>server.close(resolve));
const endpoint="http://127.0.0.1:"+port;
const env={...process.env};
for(const key of Object.keys(env))if(key.startsWith("DYUI_"))delete env[key];
env.DYUI_EVALUATION_VARIANT=variant;
env.WEBVIEW2_USER_DATA_FOLDER=join(base,"dev.dyui.desktop","test-profiles","step33","WebView");
env.WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS="--remote-debugging-address=127.0.0.1 --remote-debugging-port="+port;
const child=spawn(join(base,"DyUI","dyui-desktop.exe"),[],{env,stdio:"ignore"});
let browser,page,start,phase="launch",metrics;
const trial={id:randomUUID(),version,task,variant,model:"",outcome:"interrupted",elapsedMs:0,
  openingMs:null,sceneMs:null,commitMs:null,input:null,output:null,calls:null,
  specialist:"unknown",customMotion:null,correct:null,cues:0};
const focus=async()=>{
  ps('(New-Object -ComObject WScript.Shell).AppActivate('+child.pid+')');
  await page.bringToFront();
  await page.waitForFunction(()=>document.hasFocus());
};
const btn=name=>page.getByRole("button",{name,exact:true});
const elapsed=()=>Math.round(performance.now()-start);
try{
  for(let i=0;i<300 && child.exitCode===null;i++){
    if((await fetch(endpoint+"/json/version").catch(()=>null))?.ok)break;
    await sleep(250);
  }
  browser=await chromium.connectOverCDP(endpoint);
  for(let i=0;i<120 && !page;i++){
    page=browser.contexts().flatMap(c=>c.pages()).find(p=>/^https?:\/\/tauri\.localhost\//.test(p.url()));
    if(!page)await sleep(250);
  }
  if(!page)throw Error();
  page.setDefaultTimeout(20000);
  await page.locator(".workspace").waitFor();
  await focus();
  phase="fresh chat";
  await page.keyboard.press("Control+n");
  await sleep(2000);
  if(await page.locator(".scene-switch").count())await btn("Chat").click();
  await page.locator(".desk-title").waitFor();
  const input=page.getByRole("textbox",{name:"Scene input"});
  trial.model=(await page.locator(".model-picker").innerText()).trim();
  if(!/^(?:[\w.-]+\/)?deepseek[-/][\w.:/-]+$/i.test(trial.model) ||
      await input.inputValue() || await page.locator(".turn,.context,.explore-dock").count() ||
      !/^New chat$/i.test((await page.locator(".desk-title").innerText()).trim()) ||
      await page.getByLabel("Response format").inputValue()!=="auto")throw Error();
  await focus();
  await input.fill(questions[task]);
  await sleep(1100);
  phase="send";
  start=performance.now();
  await btn("Send").click();
  phase="delivery";
  let busy=false;
  for(;;){
    const state=await page.evaluate(()=>({
      opening:!!document.querySelector(".opening"),ready:!!document.querySelector(".opening[data-ready=true][data-held=true]"),
      scene:!!document.querySelector(".workspace[data-surface=scene] article .live-stage, .workspace[data-surface=scene] .moving>.node"),
      waiting:!!document.querySelector('[aria-label="Cancel request"]'),
      error:!!document.querySelector("form .agent-answer[role=alert]"),
      reply:!!document.querySelector("form .agent-answer,.turn.assistant"),
      focus:document.querySelector(".activity-state")?.innerText.includes("Return to DyUI")
    }));
    if(state.opening && trial.openingMs===null)trial.openingMs=elapsed();
    if(state.scene && trial.sceneMs===null)trial.sceneMs=elapsed();
    if(state.ready && await btn("Continue to scene").isVisible())await btn("Continue to scene").click();
    if(state.focus)await focus();
    busy ||= state.waiting;
    if(!state.waiting && !state.opening && (state.scene || state.reply || busy && elapsed()>6000))break;
    if(!state.waiting && state.opening && state.reply && !state.ready)break;
    if(elapsed()>210000){trial.outcome="timeout";throw Error();}
    await sleep(140);
  }
  await sleep(1100);
  metrics=await page.evaluate(()=>performance.getEntriesByName("dyui:turn").at(-1)?.detail);
  phase="confirm variant";
  if(metrics?.variant!==variant){trial.outcome="unconfirmed";throw Error();}
  const specialist=metrics.attempts.find(a=>a.specialist);
  if(specialist?.reason)trial.reason=specialist.reason;
  if(specialist?.simplified)trial.simplified=true;
  if(specialist?.fitted)trial.fitted=true;
  Object.assign(trial,{input:metrics.inputTokens,output:metrics.outputTokens,calls:metrics.attempts.length,
    commitMs:metrics.firstCommitMs,specialist:specialist?.outcome??"none"});
  if(specialist)console.log("Specialist",specialist.specialist,specialist.outcome,specialist.reason??"");
  if(metrics.firstCommitMs===null){
    trial.outcome=await page.locator(".turn.assistant").count()?"text":"error";
  }else{
    phase="display";
    await page.locator(".workspace[data-surface=scene] .moving>.node").first().waitFor();
    trial.sceneMs??=elapsed();
    trial.outcome="scene";
  }
  trial.elapsedMs=elapsed();
  if(trial.outcome==="scene"){
    phase="inspect";
    await page.locator(".motion-layer[data-phase=settled]").waitFor({state:"attached"});
    trial.cues=await page.locator(".cinematic .cue-list button").count();
    const states=[],samples=[],geometry=[];
    for(let i=0;i<trial.cues;i++){
      await btn("Cue "+(i+1)).click();
      await sleep(500);
      const frame=await page.evaluate(i=>{
        const tracks=[...document.querySelectorAll("article .live-stage")];
        if(!tracks.length || tracks.some(t=>t.dataset.cue!==String(i) || t.dataset.running!=="false"))return null;
        const marks=[...document.querySelectorAll('[data-region^="cue-'+i+'-"]')];
        const read=prefix=>marks.filter(el=>el.dataset.region.startsWith("cue-"+i+"-"+prefix));
        const state=Object.fromEntries([...document.querySelectorAll(".execution-view .state-view button")]
          .map(b=>[b.querySelector("small")?.textContent,b.lastChild.textContent.replace(/\s/g,"")]));
        const labels=read("v-").map(m=>m.getAttribute("aria-label"));
        const get=matches=>{
          const found=labels.find(s=>s && matches(s));
          const match=found?.match(/(-?\d+(?:\.\d+)?)\s*(?:°?\s*C|degrees Celsius)?\s*$/i);
          return match?Number(match[1]):null;
        };
        const gap=/gap|excess|difference|above|delta|^dT\b/i;
        const readings=[get(s=>!gap.test(s) && /temperature|^T\b/i.test(s)),get(s=>gap.test(s))];
        const art=read("art-").map(el=>{
          const {x,y,width,height}=el.getBBox();
          return [el.dataset.region.slice(("cue-"+i+"-").length),x,y,width,height];
        });
        return {state,readings,art};
      },i);
      if(!frame)throw Error();
      states.push(frame.state);
      samples.push(frame.readings.filter(n=>n!==null));
      geometry.push(frame.art);
    }
    trial.correct=task==="graph"?graphScore(states):coolingScore(samples);
    if(task==="cooling"){
      trial.customMotion=geometry.length<2?null:geometry[0].length>0 &&
        geometry.slice(1).some(frame=>frame.some(([id,...box])=>{
          const prior=geometry[0].find(m=>m[0]===id);
          return prior && box.some((n,k)=>Math.abs(n-prior[k+1])>.01);
        }));
      console.log("Temperature and gap",samples,"custom shape count",geometry[0]?.length??0);
      console.log("Changed shape bounds by cue",geometry[0]?.map(([id])=>geometry.map(frame=>
        frame.find(mark=>mark[0]===id)?.slice(1))).filter(track=>track.every(Boolean) &&
          track.some(box=>box.some((n,k)=>Math.abs(n-track[0][k])>.01))));
    }
    if(process.env.DYUI_CAPTURE_SCENE==="1" && trial.cues){
      await page.locator("section.field").screenshot({path:"target/"+trial.id+".png"});
    }
  }
}catch{
  console.error("Trial stopped during",phase);
  process.exitCode=1;
}finally{
  if(start!==undefined){
    trial.elapsedMs ||= elapsed();
    mkdirSync("target/trials",{recursive:true});
    writeFileSync("target/trials/"+trial.id+".json",JSON.stringify(trial,null,2)+"\n",{flag:"wx"});
    console.log(trial);
  }
  await browser?.close().catch(()=>{});
  if(child.exitCode===null){
    ps("$p=Get-Process -Id "+child.pid+" -ErrorAction SilentlyContinue;if($p){$null=$p.CloseMainWindow()}");
    for(let i=0;i<120 && child.exitCode===null;i++)await sleep(150);
    if(child.exitCode===null){child.unref();process.exitCode=1;}
  }
}
