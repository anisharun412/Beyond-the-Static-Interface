// Opt-in Windows trial. No provider credentials, prompts from the local
// profile, provider bodies or screenshots are written to the study record.
import {chromium} from "playwright-core";
import {inspectCompression,inspectRotary} from "./contact-probe.mjs";
import {inspectIncline,inspectPassage,inspectSlide,inspectSeat,inspectProfile} from "./contact-probe.mjs";
import {createServer} from "node:net";
import {spawn,execFileSync} from "node:child_process";
import {setTimeout as sleep} from "node:timers/promises";
import {randomUUID} from "node:crypto";
import {join} from "node:path";
import {mkdirSync,readdirSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {questions,variants,graphScore,readPair,viewScore,motionScore,filmScore,intersectionCycle,seatCycle,roundedContact,singleDelivery} from "./score.mjs";

const [flag,task,variant]=process.argv.slice(2);
if(process.platform!=="win32" || flag!=="--live" || !Object.hasOwn(questions,task) || !variants.includes(variant))
  throw Error("Usage on Windows: node tools/evaluation/src/installed.mjs --live "+Object.keys(questions).join("|")+" original|director|delegated");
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
// Compare directory names in memory only. Never remove a worker's files
// from the test harness or include a user's path in the trial record.
const staged=()=>readdirSync(tmpdir()).filter(n=>/^dyui-agent-[a-zA-Z0-9]{6}$/.test(n));
const existing=new Set(staged());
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
  await page.waitForFunction(()=>{
    const frame=document.querySelector(".motion-layer");
    return document.hasFocus() && (!frame || frame.dataset.phase==="settled");
  });
  phase="send";
  start=performance.now();
  await btn("Send").click();
  phase="delivery";
  let idleSince,lastPhase;
  for(;;){
    const state=await page.evaluate(()=>({
      phase:["Starting the agent","Contacting the provider","Provider responded","Checking illustrated parts",
        "Corrected hidden parts","Requesting a corrected drawing","Drawing could not be verified"]
        .find(label=>document.querySelector(".activity-state")?.textContent?.includes(label)),
      opening:!!document.querySelector(".opening"),ready:!!document.querySelector(".opening[data-ready=true][data-held=true]"),
      scene:!!document.querySelector(".workspace[data-surface=scene] article .live-stage, .workspace[data-surface=scene] .moving>.node"),
      waiting:!!document.querySelector('[aria-label="Cancel request"]'),
      error:!!document.querySelector("form .agent-answer[role=alert]"),
      reply:!!document.querySelector("form .agent-answer,.turn.assistant"),
      focus:document.querySelector(".activity-state")?.innerText.includes("Return to DyUI")
    }));
    if(state.phase && state.phase!==lastPhase){
      lastPhase=state.phase;
      if(lastPhase==="Contacting the provider")trial.providerContactMs??=elapsed();
      console.log("Observed UI",elapsed(),lastPhase);
    }
    if(state.opening && trial.openingMs===null)trial.openingMs=elapsed();
    if(state.scene && trial.sceneMs===null)trial.sceneMs=elapsed();
    if(state.ready && await btn("Continue to scene").isVisible())await btn("Continue to scene").click();
    if(state.focus)await focus();
    // The cancel control can briefly disappear before the final receipt.
    // Measure continuous idle time instead of total time since submission.
    if(state.waiting || state.opening)idleSince=undefined;
    else{
      idleSince??=elapsed();
      if(state.scene || state.reply || elapsed()-idleSince>10000)break;
    }
    if(!state.waiting && state.opening && state.reply && !state.ready)break;
    if(elapsed()>210000){trial.outcome="timeout";throw Error();}
    await sleep(140);
  }
  await sleep(1100);
  metrics=await page.evaluate(()=>performance.getEntriesByName("dyui:turn").at(-1)?.detail);
  phase="confirm variant";
  if(metrics?.variant!==variant){
    const diagnostic=await page.evaluate(()=>{
      if(performance.getEntriesByName("dyui:metrics-rejected").length)return "invalid metrics";
      const notice=document.querySelector("form .agent-answer")?.textContent??"";
      return ["rate limit","refused access","temporarily unavailable","provider rejected","connect to the provider",
        "worker stopped","no text or scene","malformed tool data","ran out of output space","conflicting or parallel tool calls",
        "timed out","not ready","isn't ready","unsupported response","local model process could not finish",
        "worker pipe failed","worker reply exceeded","worker closed","worker sent an invalid message",
        "scene storage failed","scene controller disconnected","scene verification failed",
        "scene database could not","scene authorization expired","saved scene advanced","scene integrity verification",
        "scene encoding failed","scene receipt did not match","scene database format",
        "worker could not access","worker returned an invalid scene format",
        "could not start this question","could not save","could not","cancelled","interrupted",
        "return to dyui","restore the window","view to settle","scene changed","view changed","draft again",
        "stopped before contacting","request or output budget","invalid","tool call","failed","unavailable"]
        .find(label=>notice.toLowerCase().includes(label))??
        (notice?"other notice":"no notice");
    });
    console.error("No verified metrics:",diagnostic);
    trial.outcome="unconfirmed";throw Error();
  }
  const specialist=metrics.attempts.find(a=>a.specialist);
  trial.drawingRejections=metrics.rejections.drawing;
  trial.modelRejections=metrics.rejections.model;
  if(metrics.modelIssues)trial.modelIssues=metrics.modelIssues;
  if(metrics.drawingIssues)trial.drawingIssues=metrics.drawingIssues;
  if(metrics.attempts.some(a=>a.retryCause))trial.retryCauses=metrics.attempts.map(a=>a.retryCause??null);
  if(specialist)trial.specialistRole=specialist.specialist;
  if(specialist?.recoveredFrom)trial.recoveredFrom=specialist.recoveredFrom;
  if(specialist?.primaryIssue)trial.primaryIssue=specialist.primaryIssue;
  if(specialist?.reason)trial.reason=specialist.reason;
  if(specialist?.simplified)trial.simplified=true;
  if(specialist?.fitted)trial.fitted=true;
  Object.assign(trial,{input:metrics.inputTokens,output:metrics.outputTokens,calls:metrics.attempts.length,
    httpStatuses:metrics.attempts.map(a=>a.status),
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
    phase="verified controls";
    if(await page.locator("article .live-stage").count())
      await page.locator(".cinematic:not([inert]) .cue-list button").first().waitFor();
    trial.cues=await page.locator(".cinematic .cue-list button").count();
    const states=[],samples=[],geometry=[],plots=[],cameras=[],exposed=[],contacts=[],tracers=[],ports=[],axles=[];
    const thermal=[],physical=[];
    for(let i=0;i<trial.cues;i++){
      phase="seek "+i;
      const cue=page.locator(".cinematic .cue-list button").nth(i);
      await cue.focus();
      await cue.press("Enter");
      phase="settle "+i;
      await page.waitForFunction(index=>{
        const stages=[...document.querySelectorAll("article .live-stage")];
        return stages.length && stages.every(el=>el.dataset.cue===String(index) && el.dataset.running==="false");
      },i);
      await sleep(500);
      phase="measure "+i;
      const frame=await page.evaluate(({i,inspectFills})=>{
        const tracks=[...document.querySelectorAll("article .live-stage")];
        if(!tracks.length || tracks.some(t=>t.dataset.cue!==String(i) || t.dataset.running!=="false"))return null;
        const marks=[...document.querySelectorAll('[data-region^="cue-'+i+'-"]')];
        const read=prefix=>marks.filter(el=>el.dataset.region.startsWith("cue-"+i+"-"+prefix));
        const state=Object.fromEntries([...document.querySelectorAll(".execution-view .state-view button")]
          .map(b=>[b.querySelector("small")?.textContent,b.lastChild.textContent.replace(/\s/g,"")]));
        const labels=tracks.map(track=>read("v-").filter(m=>track.contains(m)).map(m=>m.getAttribute("aria-label")));
        const exposed=[];
        const contacts=[],tracers=[];
        const marksInWorld=read("art-");
        const shape=(id,tag)=>marksInWorld.find(el=>el.dataset.region==="cue-"+i+"-art-"+id)?.querySelector(tag);
        const names=read("art-body").filter(el=>el.dataset.region.endsWith("_name"));
        const wells=marksInWorld.filter(el=>/-art-body\d+_\d+$/.test(el.dataset.region) && el.querySelector("rect"));
        const contained=wells.every(el=>{
          const body=el.dataset.region.match(/(body\d+)_/)[1];
          const hull=shape(body+"_0","path");
          if(!hull)return false;
          const {x,y,width,height}=el.getBBox();
          const toHull=hull.getScreenCTM().inverse().multiply(el.getScreenCTM());
          return [0,.5,1].every(u=>[0,.5,1].every(v=>hull.isPointInFill(
            new DOMPoint(x+u*width,y+v*height).matrixTransform(toHull))));
        });
        const beams=[0,1].map(j=>{
          const beam=shape("span"+j+"_0","line");
          return beam && getComputedStyle(beam).stroke;
        });
        const checks={names:names.length,interior:wells.length?contained:null,
          sameInk:!!beams[0] && beams[0]===beams[1]};
        const story=read("story-");
        if(story.length){
          const world=story[0].parentElement;
          const mat=world.ownerSVGElement.getScreenCTM().inverse().multiply(world.getScreenCTM());
          const zoom=Math.hypot(mat.a,mat.b);
          checks.story={view:read("take-")[0]?.textContent?.split("/").at(-1)?.trim(),zoom,
            parts:story.map(el=>[el.dataset.region.slice(("cue-"+i+"-").length),
              el.querySelector("path")?.getAttribute("d"),Number(el.getAttribute("opacity")),
              !!el.querySelector("linearGradient") && getComputedStyle(el.querySelector("path")).fill!=="none"])};
        }
        const ports=[];
        let sloped=0;
        for(const j of [0,1,2]){
          const beam=shape("span"+j+"_0","line")??shape("span"+j+"_0-pipe","path");
          if(!beam)continue;
          const ends=[beam.getPointAtLength(0),beam.getPointAtLength(beam.getTotalLength())];
          if(Math.abs(ends[0].y-ends[1].y)>2)sloped++;
          for(const k of [1,2]){
            const edge=shape("body"+(j+k-1)+"_1","path");
            if(!edge)continue;
            const p=ends[k-1]
              .matrixTransform(beam.getScreenCTM()).matrixTransform(edge.getScreenCTM().inverse());
            if(edge.isPointInStroke(p))ports.push(j+"-"+k);
          }
        }
        checks.sloped=sloped;
        const actorKey=m=>m.dataset.region.replace(/_(?:p\d+|f-[A-Za-z0-9]+)$/,"");
        const paths=marksInWorld.filter(m=>actorKey(m)!==m.dataset.region);
        const paint=id=>paths.filter(m=>actorKey(m)==="cue-"+i+"-art-"+id)
          .map(m=>m.querySelector("path")).filter(p=>p && getComputedStyle(p).fill!=="none");
        const rider=paint("rider"),support=paint("surface");
        if(rider.length && support.length){
          // Inspect actual painted edges in screen space. Test a point
          // just inside both shapes on opposite sides of the contact.
          const floor=Math.max(...rider.map(p=>p.getBoundingClientRect().bottom));
          const inside=(p,x,y)=>p.isPointInFill(new DOMPoint(x,y).matrixTransform(p.getScreenCTM().inverse()));
          checks.grounded=rider.some(p=>{
            const r=p.getBoundingClientRect();
            if(floor-r.bottom>.2)return false;
            return Array.from({length:101},(_,j)=>r.left+j*r.width/100).some(x=>
              inside(p,x,floor-.25) && support.some(s=>inside(s,x,floor+.25) && !inside(s,x,floor-.25)));
          });
        }
        const tracer=paint("tracer")[0],outlet=paint("outlet");
        if(tracer && outlet.length){
          const r=tracer.getBoundingClientRect();
          const center=new DOMPoint(r.x+r.width/2,r.y+r.height/2);
          checks.arrived=outlet.some(p=>p.isPointInFill(center.matrixTransform(p.getScreenCTM().inverse())));
          const trail=shape("flow-trail","path"),walls=paint("casing").concat(outlet);
          if(trail){
            const length=trail.getTotalLength();
            const screen=t=>trail.getPointAtLength(t*length).matrixTransform(trail.getScreenCTM());
            const tip=screen(1);
            checks.attached=Math.hypot(tip.x-center.x,tip.y-center.y)<.5;
            if(length>0){
              const fills=walls.map(p=>[p,p.getScreenCTM().inverse()]);
              checks.inside=Array.from({length:201},(_,j)=>screen(j/200)).every(point=>
                fills.some(([p,inverse])=>p.isPointInFill(point.matrixTransform(inverse))));
            }
          }
          checks.markerSize=Math.floor(Math.min(r.width,r.height));
        }
        checks.actors=new Set(paths.map(actorKey)).size;
        const courier=read("courier-").find(m=>m.dataset.region.endsWith("-disc"))?.querySelector("circle");
        const lanes=read("lane-").map(m=>m.querySelector("path")).filter(Boolean);
        if(courier && lanes.length){
          // Resolve both ends from the painted geometry, independently of
          // the provider IDs. Retain counts only, never model content.
          const center=el=>{const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};};
          const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
          const actors=read("art-unit").filter(m=>m.dataset.region.endsWith("-base"));
          const nearest=p=>actors.slice().sort((a,b)=>gap(center(a),p)-gap(center(b),p))[0];
          const active=lanes.sort((a,b)=>parseFloat(getComputedStyle(b).strokeWidth)-parseFloat(getComputedStyle(a).strokeWidth))[0];
          const end=t=>active.getPointAtLength(t*active.getTotalLength()).matrixTransform(active.getScreenCTM());
          const name=m=>marks.find(el=>el.dataset.region===m?.dataset.region.replace(/-base$/,"_name"))?.textContent;
          const from=nearest(end(0)),to=nearest(end(1)),payload=read("payload-")[0]?.textContent;
          checks.edge=[actors.indexOf(from),actors.indexOf(to)];
          const line=document.querySelector(".cinematic:not([inert]) .cinematic-caption")?.textContent?.trim();
          checks.transfer=!!(from && to && from!==to && payload && nearest(center(courier))===to &&
            gap(center(from),end(0))<2 && gap(center(to),end(1))<2 &&
            line?.startsWith(name(from)+" sends "+payload+" to "+name(to)+"."));
          checks.parts=new Set(read("art-unit").filter(m=>/_(f-part|layer[0-2])$/.test(m.dataset.region) && m.style.transform)
            .map(m=>m.dataset.region.split("_")[0])).size;
          checks.layers=read("art-unit").filter(m=>/_layer[0-2]$/.test(m.dataset.region) &&
            m.querySelector("path")?.getTotalLength()>0).length;
        }
        // Summarize actual vector layers without saving any artwork or
        // colors. These counts describe variety, not aesthetic quality.
        const painted=paths.map(m=>m.querySelector("path")).filter(Boolean);
        checks.actorInks=new Set(painted.flatMap(p=>{
          const style=getComputedStyle(p);
          return [style.fill,style.stroke].filter(c=>c!=="none");
        })).size;
        checks.travelGuides=marksInWorld.filter(m=>/-art-travel-[01]$/.test(m.dataset.region)).length;
        const stream=shape("pulse-flow","circle");
        const incident=shape("incident","line"),ray=shape("transmitted-flow","line");
        if(incident && ray){
          const end=(line,n)=>new DOMPoint(line["x"+n].baseVal.value,line["y"+n].baseVal.value)
            .matrixTransform(line.getScreenCTM());
          const p=end(incident,2),q=end(ray,1),r=end(ray,2);
          const length=Math.hypot(r.x-q.x,r.y-q.y);
          if(length>5 && Math.hypot(p.x-q.x,p.y-q.y)<.5){
            // Probe inside the leading edge in screen coordinates. A label
            // claiming the beam is off is insufficient without a solid here.
            const hit=new DOMPoint(q.x+2*(r.x-q.x)/length,q.y+2*(r.y-q.y)/length);
            checks.obstructed=paths.some(m=>{
              const path=m.querySelector("path");
              return path && getComputedStyle(path).fill!=="none" &&
                path.isPointInFill(hit.matrixTransform(path.getScreenCTM().inverse()));
            });
            checks.transmitting=Number(getComputedStyle(ray.parentElement).opacity)>.9;
            const aperture=shape("aperture-flow","path");
            if(aperture)checks.apertureLit=Number(getComputedStyle(aperture.parentElement).opacity)>.9;
          }
        }
        checks.streamVisible=!!stream && Number(getComputedStyle(stream.parentElement).opacity)>.9;
        const drop=shape("drop0-flow","circle"),blade=shape("gate_p0","path");
        checks.discharging=!!drop && Number(getComputedStyle(drop.parentElement).opacity)>.9;
        if(drop && blade){
          const g=blade.getBoundingClientRect(),d=drop.getBoundingClientRect();
          checks.gateClear=d.right<g.left || d.left>g.right;
        }
        checks.paths=paths.map(m=>m.querySelector("path")?.getAttribute("d"));
        const pins=read("art-pin-");
        const armLabel=shape("arm_name","text");
        if(armLabel && pins.length===1){
          // Remove the shared camera. A zoom must not earn tracking credit.
          const matrix=pins[0].getScreenCTM().inverse().multiply(armLabel.getScreenCTM());
          const anchor=new DOMPoint(armLabel.x.baseVal[0].value,armLabel.y.baseVal[0].value).matrixTransform(matrix);
          checks.armLabel={x:anchor.x,y:anchor.y,upright:Math.abs(matrix.b)<.001 && matrix.a>0};
        }
        const hubs=marksInWorld.filter(m=>m.dataset.region.endsWith("_hub"));
        checks.camera=(pins[0]??paths[0])?.parentElement?.getAttribute("transform");
        checks.copies=marksInWorld.filter(m=>/_r\d+$/.test(m.dataset.region)).length;
        checks.turns=hubs.map(h=>{
          const matrix=h.getScreenCTM();
          return Math.round(Math.atan2(matrix.b,matrix.a)*1800/Math.PI);
        });
        const center=g=>{
          const c=g.querySelector("circle");
          return new DOMPoint(c.cx.baseVal.value,c.cy.baseVal.value).matrixTransform(c.getScreenCTM());
        };
        checks.aligned=pins.length>0 && pins.length===hubs.length && pins.every((pin,k)=>{
          const a=center(pin),b=center(hubs[k]);
          return Math.hypot(a.x-b.x,a.y-b.y)<.25;
        });
        checks.contacts=0;
        checks.paintedEnds=0;
        const rims=[shape("driver_p0","path"),shape("driven_p0","path")];
        if(rims.every(Boolean)){
          const belt=shape("belt","path");
          // Derive centres and radii from actual SVG transforms. Sampling
          // both wraps rules out a belt that reaches only one pulley.
          const circles=rims.map(p=>{
            const box=p.getBBox(),matrix=p.getScreenCTM();
            const point=new DOMPoint(box.x+box.width/2,box.y+box.height/2).matrixTransform(matrix);
            return {x:point.x,y:point.y,r:box.width/2*Math.hypot(matrix.a,matrix.b)};
          });
          const [a,b]=circles;
          checks.radii=circles.map(c=>c.r);
          const distance=Math.hypot(a.x-b.x,a.y-b.y);
          if(!belt)checks.touch=Math.abs(distance-a.r-b.r)<.8;
          else{
            const length=belt.getTotalLength(),matrix=belt.getScreenCTM();
            const samples=Array.from({length:257},(_,i)=>belt.getPointAtLength(length*i/256).matrixTransform(matrix));
            const pad=Number.parseFloat(getComputedStyle(belt).strokeWidth)*Math.hypot(matrix.a,matrix.b)/2;
            checks.clearLabels=["driver","driven"].every(id=>{
              const box=shape(id+"_name","text")?.getBoundingClientRect();
              return box?.width>0 && samples.every(p=>p.x<box.left-pad || p.x>box.right+pad ||
                p.y<box.top-pad || p.y>box.bottom+pad);
            });
            checks.wrap=distance>a.r+b.r && circles.every(c=>{
              const gaps=samples.map(p=>Math.hypot(p.x-c.x,p.y-c.y)-c.r);
              return Math.min(...gaps)>-.8 && gaps.filter(d=>Math.abs(d)<.8).length>=8;
            });
          }
        }
        checks.surfaceContacts=0;
        const fixed=shape("switch-fixed","circle"),moving=shape("switch-moving","circle");
        if(fixed && moving){
          const tip=el=>new DOMPoint(el.cx.baseVal.value,el.cy.baseVal.value).matrixTransform(el.getScreenCTM());
          const a=tip(fixed),b=tip(moving);
          checks.closed=Math.hypot(a.x-b.x,a.y-b.y)<.1;
        }
        for(let j=0;j<7;j++){
          const id="joint-"+j,rod=shape(id,"line")??shape(id,"path");
          if(!rod)continue;
          if(j===0 && rod.localName==="path"){
            // Use local coordinates to exclude changes in camera scale.
            const a=rod.getPointAtLength(0),b=rod.getPointAtLength(rod.getTotalLength());
            checks.springSpan=Math.hypot(a.x-b.x,a.y-b.y);
          }
          if(j===0 && rod.localName==="line" && Math.abs(rod.x1.baseVal.value-rod.x2.baseVal.value)<.1)
            checks.drop=rod.y2.baseVal.value-rod.y1.baseVal.value;
          for(const k of [1,2]){
            const pin=shape(id+(k===1?"-a":"-b"),"circle");
            if(!pin)continue;
            const p=rod.getPointAtLength(k===1?0:rod.getTotalLength()).matrixTransform(rod.getScreenCTM());
            const q=new DOMPoint(pin.cx.baseVal.value,pin.cy.baseVal.value).matrixTransform(pin.getScreenCTM());
            if(Math.hypot(p.x-q.x,p.y-q.y)<.1){
              checks.contacts++;
              if(paths.some(m=>{
                const layer=m.querySelector("path");
                if(!layer || getComputedStyle(layer).fill==="none")return false;
                const pos=p.matrixTransform(layer.getScreenCTM().inverse());
                return [-.1,0,.1].some(dx=>[-.1,0,.1].some(dy=>
                  layer.isPointInFill(new DOMPoint(pos.x+dx,pos.y+dy))));
              }))checks.paintedEnds++;
            }
            if(j===0 && paths.some(m=>{
              const actor=k===1?"support":"load";
              if(!m.dataset.region.startsWith("cue-"+i+"-art-"+actor+"_p"))return false;
              const path=m.querySelector("path");
              if(!path)return false;
              const pos=p.matrixTransform(path.getScreenCTM().inverse()),style=getComputedStyle(path);
              // Check the painted path in its own coordinates, ignoring
              // the pin itself. Allow for rounding at a filled boundary.
              return [-.1,0,.1].some(dy=>{
                const pt=new DOMPoint(pos.x,pos.y+dy);
                return style.fill!=="none" && path.isPointInFill(pt) ||
                  style.stroke!=="none" && path.isPointInStroke(pt);
              });
            }))checks.surfaceContacts++;
          }
        }
        const ring=shape("azimuth_0","circle"),hub=shape("rotor_1","circle");
        const axle=ring && hub?(()=>{
          const c=new DOMPoint(hub.cx.baseVal.value,hub.cy.baseVal.value)
            .matrixTransform(hub.getScreenCTM()).matrixTransform(ring.getScreenCTM().inverse());
          return Math.hypot(c.x-ring.cx.baseVal.value,c.y-ring.cy.baseVal.value)<.05 &&
            !!shape("azimuth_1","path") && !!shape("azimuth_3","line");
        })():false;
        const rail=marksInWorld.find(el=>el.dataset.region.endsWith("-art-rail_0"))?.firstElementChild;
        const art=marksInWorld.filter(el=>!el.querySelector("text")).map(el=>{
          const {x,y,width,height}=el.getBBox();
          const id=el.dataset.region.slice(("cue-"+i+"-").length);
          // Apply the child transform only. The camera is a common
          // transform and must not count as movement or close a gap.
          const child=el.parentElement.getScreenCTM().inverse().multiply(el.getScreenCTM());
          const center=new DOMPoint(x+width/2,y+height/2).matrixTransform(child);
          if(el.querySelector("circle") && rail && ["line","rect"].includes(rail.localName)){
            const box=rail.getBBox();
            const top=box.y-(rail.localName==="line"?rail.strokeWidth?.baseVal?.value??Number(rail.getAttribute("stroke-width")):0)/2;
            if(center.x>=box.x && center.x<=box.x+box.width && Math.abs(center.y+height/2-top)<.05)
              contacts.push([id,center.x]);
          }
          if(id.endsWith("-flow")){
            const pipe=marksInWorld.find(m=>m.dataset.region===el.dataset.region.replace(/-flow$/,"-pipe"))?.querySelector("path");
            // isPointInStroke uses the actual rendered path, in world coordinates.
            if(pipe?.isPointInStroke(center))tracers.push([id,center.x,center.y]);
          }
          // A correct SVG box can be hidden behind an opaque panel.
          // Check the actual selection target after camera transforms.
          if(inspectFills && el.querySelector("rect")){
            const r=el.getBoundingClientRect();
            let hits=0;
            for(const u of [.2,.5,.8])for(const v of [.2,.5,.8]){
              if(el.contains(document.elementFromPoint(r.left+r.width*u,r.top+r.height*v)))hits++;
            }
            if(hits>=5)exposed.push(id);
          }
          const angle=Math.atan2(child.b,child.a)*180/Math.PI;
          if(id==="art-span1_0" && el.querySelector("line")){
            const thickness=Number(el.querySelector("line").getAttribute("stroke-width"));
            return [id,x,y-thickness/2,width,thickness,0];
          }
          return [id,center.x-width/2,center.y-height/2,width,height,Math.abs(angle+180)<.001?180:angle];
        });
        const film=tracks.length===1 && tracks[0].hasAttribute("data-film");
        const plot=film?read("v-").map((_,j)=>{
          const dot=read("sample"+j)[0]?.querySelector("circle");
          return dot?[dot.cx.baseVal.value,dot.cy.baseVal.value]:null;
        }):null;
        const subject=shape("subject_1","path"),name=shape("subject_name","text");
        const shade=subject && name?.textContent?.trim() && shape("gauge0_0","rect")?subject.getAttribute("fill"):null;
        return {state,labels,art,plot,exposed,contacts,tracers,ports,axle,shade,checks,camera:film?read("art-")[0]?.parentElement?.getAttribute("transform"):null};
      },{i,inspectFills:task==="transfer"});
      if(!frame)throw Error();
      if(process.env.DYUI_CAPTURE_SCENE==="1" && (frame.checks.actors || frame.checks.story || ["interrupter","plotter","detent"].includes(task)) && i<trial.cues-1){
        await page.locator("section.field").screenshot({path:"target/"+trial.id+"-"+i+".png"});
      }
      states.push(frame.state);
      samples.push(frame.labels.map(labels=>readPair(task,labels)));
      geometry.push(frame.art);
      thermal.push(frame.shade);
      if(task==="wedge")frame.checks.incline=await page.evaluate(inspectIncline,i);
      if(task==="sealStory")frame.checks.compression=await page.evaluate(inspectCompression);
      if(task==="camStory" || task==="yokeStory")frame.checks.rotary=await page.evaluate(inspectRotary);
      if(task==="damper")frame.checks.passage=await page.evaluate(inspectPassage,i);
      if(task==="detent")frame.checks.seats=await page.evaluate(inspectSeat,i);
      if(["stylus","detent"].includes(task))frame.checks.profiles=await page.evaluate(inspectProfile,i);
      if(["gripper","solenoid","press"].includes(task))frame.checks.slide=await page.evaluate(inspectSlide,{i,task});
      physical.push(frame.checks);
      ports.push(frame.ports);
      axles.push(frame.axle);
      exposed.push(frame.exposed);
      contacts.push(frame.contacts);
      tracers.push(frame.tracers);
      if(frame.plot){
        // Match the observed label order to the reference, including when
        // the director chose the second physical quantity first.
        const indices=[];
        const pair=readPair(task,frame.labels[0],indices);
        plots.push(pair.map((_,j)=>frame.plot[indices[j]]??null));
        cameras.push(frame.camera);
      }
    }
    if(trial.cues>1){
      phase="replay";
      const toggle=page.locator(".cinematic:not([inert]) .stage-play");
      const checkSpeech=process.env.DYUI_VERIFY_SPEECH==="1";
      if(checkSpeech){
        await btn("Voice off").click();
        await page.evaluate(()=>performance.clearMeasures("dyui.narration.start"));
      }
      await toggle.click();
      await page.waitForFunction(()=>document.querySelector('article .live-stage[data-running=true]'));
      if(checkSpeech){
        phase="speech";
        await page.waitForFunction(()=>document.querySelector('.cinematic[data-speaking=true],.cinematic [role=status]'));
        const start=await page.evaluate(()=>performance.getEntriesByName("dyui.narration.start").at(-1)?.duration);
        if(start!==undefined){
          await page.waitForFunction(()=>document.querySelector('.cinematic[data-speaking=true]') &&
            Number(document.querySelector("article .live-stage").dataset.progress)>.02);
          trial.voiceStartMs=Math.ceil(start);
        }else trial.voiceStartMs=null;
      }
      phase="pause";
      await toggle.click();
      await page.waitForFunction(()=>!document.querySelector('article .live-stage[data-running=true]'));
      const sample=()=>page.locator("article .live-stage").first().getAttribute("data-progress");
      const held=await sample();
      await sleep(180);
      if(held===null || held!==await sample())throw Error("Playback drifted");
      if(checkSpeech && await page.locator('.cinematic [aria-pressed=true]').count()){
        await page.locator('.cinematic[data-speaking=false]').waitFor();
        await btn("Voice on").click();
      }
      phase="resume";
      const courier=()=>page.evaluate(()=>{
        const disc=document.querySelector('article .live-stage [data-region$="-disc"][data-region*="-courier-"] circle');
        if(!disc)return;
        // Measure delivery in actor space, independent of camera motion.
        const svg=disc.ownerSVGElement;
        const actors=[...svg.querySelectorAll('[data-region*="-art-unit"][data-region$="-base"]')];
        const lane=svg.querySelector('[data-region*="-lane-"]');
        const world=lane?.parentElement;
        const camera=world?.getAttribute("transform");
        const shared=camera && actors.length>=2 && actors.every(a=>a.parentElement.getAttribute("transform")===camera);
        const p=new DOMPoint(disc.cx.baseVal.value,disc.cy.baseVal.value)
          .matrixTransform(disc.getScreenCTM()).matrixTransform((shared?world:svg).getScreenCTM().inverse());
        const parts=[...disc.ownerSVGElement.querySelectorAll('[data-region]')].filter(el=>
          /_(f-part|layer[0-2])$/.test(el.dataset.region)).map(el=>
          [el.dataset.region,el.style.transform,el.getAttribute("opacity")]);
        return {id:disc.parentElement.dataset.region,x:p.x,y:p.y,parts,camera:shared?camera:null,
          scenery:svg.querySelectorAll('[data-region*="-scenery-"] path').length};
      });
      const before=await courier();
      await toggle.click();
      await page.waitForFunction(p=>{
        const stage=document.querySelector("article .live-stage[data-running=true]");
        return stage && stage.dataset.progress!==p;
      },held);
      if(physical[0]?.story){
        phase="story playback";
        const observed=await page.evaluate(async last=>{
          const poses=new Map(),cameras=new Set(),moving=new Set(),seen=new Set();
          const deadline=performance.now()+55000;
          while(performance.now()<deadline){
            const stage=document.querySelector("article .live-stage");
            if(!stage || stage.dataset.running!=="true")break;
            const i=Number(stage.dataset.cue);
            seen.add(i);
            for(const node of stage.querySelectorAll('[data-region^="cue-'+i+'-story-"]')){
              if(Number(node.getAttribute("opacity"))<.2)continue;
              const group=node.parentElement;
              const mat=group.ownerSVGElement.getScreenCTM().inverse().multiply(group.getScreenCTM());
              const turn=Math.atan2(mat.b,mat.a).toFixed(4);
              cameras.add(Math.hypot(mat.a,mat.b).toFixed(4));
              // Compare only within a shot, separately from the parent camera.
              const key=node.dataset.region;
              const path=node.querySelector("path").getAttribute("d").match(/[A-Za-z]|-?\d+(?:\.\d+)?/g);
              const pose=turn+"|"+node.style.transform+"|"+path.join(" ");
              if(poses.has(key) && poses.get(key)!==pose)moving.add(i);
              poses.set(key,pose);
            }
            if(i===last && Number(stage.dataset.progress)>.85)break;
            await new Promise(resolve=>setTimeout(resolve,60));
          }
          return {visited:seen.size,motion:moving.size,views:cameras.size};
        },trial.cues-1);
        console.log("Rendered playback",observed);
        trial.storyPlayed=observed.visited;
        trial.storyAnimated=observed.motion;
        trial.customMotion=observed.motion>0;
        trial.storyCameraSamples=observed.views;
      }
      if(before){
        await sleep(850);
        const after=await courier();
        trial.sharedLens=!!(before.id===after?.id && before.camera && after.camera && before.camera!==after.camera);
        trial.sceneryLayers=before.scenery;
        if(process.env.DYUI_CAPTURE_SCENE==="1")
          await page.locator("section.field").screenshot({path:"target/"+trial.id+"-motion.png",timeout:5000});
        trial.courierTravel=before.id===after?.id && Math.hypot(after.x-before.x,after.y-before.y)>1;
        // Compare only the individual detail transform, never a parent's
        // scale pulse. A receiver may remain still until the end of a cue.
        if(before.id===after?.id && before.parts.length)
          trial.detailMotion=before.parts.some(([id,pose,opacity])=>after.parts.some(([key,next,alpha])=>
            id===key && pose && next && (pose!==next || opacity!==alpha)));
      }
      await page.locator(".cinematic:not([inert]) .cue-list button").last().press("Enter");
      await page.waitForFunction(i=>{
        const stage=document.querySelector("article .live-stage");
        return stage?.dataset.cue===String(i) && stage.dataset.running==="false";
      },trial.cues-1);
      await sleep(450);
      trial.playbackVerified=true;
    }
    phase="score";
    const qualitative=["camStory","yokeStory","spindleStory","pinStory","focusStory","dialStory","speakerStory","apertureStory","sealStory","cdn","subscribers","servo","digitize","weather","echo","mesh","pedal","failover","impact","gate","impeller","relay","drawbridge","conveyor","blower","belt","friction","solenoid","damper","wedge","gripper","press","checkvalve","slidegate","interrupter","plotter","detent","stylus"].includes(task);
    if(await page.locator("article .authored-view").count()===1 && await page.locator("article").count()===1){
      const covers=await page.evaluate(()=>{
        const paper=document.querySelector(".field > .scene-paper");
        const stage=document.querySelector("article .live-stage");
        const box=paper?.getBoundingClientRect();
        return !!(box && box.left===0 && box.top===0 && box.width===innerWidth && box.height===innerHeight &&
          getComputedStyle(paper).backgroundColor===getComputedStyle(stage).backgroundColor);
      });
      console.log("Studio paper covers the viewport and matches the stage",covers);
    }
    trial.correct=task==="graph"?graphScore(states):qualitative?null:viewScore(task,samples);
    if(task!=="graph"){
      trial.views=samples[0]?.length??0;
      if(!qualitative && plots.length && plots.length===samples.length){
        Object.assign(trial,{integrated:true,cameraChanged:new Set(cameras).size>1},filmScore(task,samples,plots));
      }
      if(!qualitative)Object.assign(trial,motionScore(task,geometry,exposed));
      if(task==="plotter")trial.intersectionCycle=intersectionCycle(geometry);
      if(task==="detent")trial.seatCycle=seatCycle(physical.map(p=>p.seats));
      if(["stylus","detent"].includes(task))trial.roundedContact=roundedContact(physical,task);
      if(["stylus","detent"].includes(task))trial.shaftContinuous=roundedContact(physical,task,false,true);
      if(task==="stylus")trial.probeLabelClear=roundedContact(physical,task,true);
      const reel=physical.map(p=>p.story);
      if(reel.length && reel.every(Boolean)){
        const base=reel[0].parts;
        trial.storyParts=base.length;
        if(task==="camStory" || task==="yokeStory"){
          const samples=physical.map(p=>p.rotary);
          console.log("Rotary stroke",samples.map(s=>s && [s.contact,s.attached,s.slide,s.slip,s.angle]));
          trial.rotaryCycle=trial.storyPlayed===5 && trial.storyAnimated>=4 && samples.length===5 &&
            samples.every((s,i)=>s && s.slot===(task==="yokeStory") && s.contact && s.attached &&
              Math.abs(s.head-samples[0].head)<.1 && Math.abs(s.rod-samples[0].rod)<.1 &&
              Math.abs(Math.sin((s.angle-i*90)*Math.PI/360))<.002) &&
            samples[0].slide-samples[2].slide>20 && Math.abs(samples[1].slip-samples[3].slip)>20 &&
            Math.abs(samples[4].slide-samples[0].slide)<.1;
        }
        if(task==="sealStory"){
          const samples=physical.map(p=>p.compression);
          trial.twoFaceContact=samples.length===4 && samples.every(p=>p && p.worst<.35);
          trial.compressed=!!(trial.twoFaceContact && samples[2].thickness<samples[1].thickness*.91 &&
            Math.abs(samples[3].thickness-samples[2].thickness)<.1 && samples[2].subject &&
            /gasket/i.test(samples[2].label) && samples[1].hatching===2);
        }
        trial.storySolids=base.filter(([id])=>reel.some(f=>f.parts.some(([key,,a,solid])=>
          key===id && a>.5 && solid))).length;
        trial.storyViews=new Set(reel.map(f=>f.view)).size;
        trial.storyZoomPct=Math.round(Math.max(...reel.map(f=>f.zoom))*100);
        trial.spatialCamera=new Set(reel.map(f=>f.zoom)).size>1;
        trial.storyReveals=base.filter(([id,,alpha])=>alpha===0 && reel.some(f=>f.view==="Cross-section" &&
          f.parts.some(([key,,a])=>id===key && a>.5))).length;
        trial.storyRedraws=base.filter(([id,d])=>reel.some(f=>
          f.parts.some(([key,path,a])=>id===key && path!==d && a>.5))).length;
        trial.storyFormChanges=base.filter(([id,d])=>reel.some(f=>f.view!=="Profile" &&
          f.parts.some(([key,path,a])=>id===key && path!==d && a>.5))).length;
      }
      if(physical[0]?.actors){
        trial.spatialActors=Math.min(...physical.map(p=>p.actors));
        if(physical.some(p=>p.transfer!==undefined)){
          trial.matchedTransfers=physical.filter(p=>p.transfer).length;
          if(["mesh","failover","pedal","impact","digitize"].includes(task))
            trial.singleDelivery=singleDelivery(physical);
          trial.articulatedParts=Math.max(...physical.map(p=>p.parts??0));
          trial.illustrationLayers=Math.min(...physical.map(p=>p.layers??0));
        }
        if(trial.spatialActors)trial.actorInks=Math.min(...physical.map(p=>p.actorInks));
        if(task==="interrupter" && physical.some(p=>p.apertureLit!==undefined))
          trial.apertureCycle=physical.length===4 && physical.every((p,i)=>p.apertureLit===(i===0 || i===3));
        trial.travelGuides=Math.min(...physical.map(p=>p.travelGuides));
        if(task==="checkvalve")trial.openFlow=physical.length===4 && physical.every((p,i)=>p.streamVisible===(i===2));
        if(task==="interrupter")trial.beamCycle=physical.length===4 &&
          physical.every((p,i)=>p.obstructed===(i===1 || i===2) && p.transmitting===!p.obstructed);
        if(task==="slidegate")trial.gateCycle=physical.length===4 &&
          physical.every((p,i)=>p.discharging===(i===2) && p.gateClear===(i===1 || i===2));
        if(["gripper","solenoid","press"].includes(task)){
          const slides=physical.map(p=>p.slide);
          trial.driveSeated=slides.length===4 && slides.every(s=>s?.seated);
          trial.travelVerified=trial.driveSeated && slides[0].gaps.every((open,j)=>{
            const [start,close,hold,end]=slides.map(s=>s.gaps[j]);
            return open>.1 && open-close>.1 && Math.abs(close-hold)<.003 && Math.abs(start-end)<.003 &&
              (task==="solenoid"?close>.05:Math.abs(close)<.003);
          });
        }
        trial.jointContacts=Math.min(...physical.map(p=>p.contacts));
        if(task==="damper"){
          const states=physical.map(p=>p.passage);
          trial.passageCycle=states.length===4 && states.every((s,i)=>s?.clear && s.mounted &&
            s.closed===(i===0 || i===3)) && states[1].side*states[2].side===-1;
        }
        if(task==="wedge"){
          const offsets=physical.map(p=>p.incline?.offset);
          trial.roundRoller=physical.every(p=>p.incline?.round===true);
          trial.guidedContact=trial.roundRoller && Math.max(...offsets)-Math.min(...offsets)>.1 &&
            physical.every(p=>p.incline?.tangent && p.incline?.guided);
        }
        if(task==="solenoid" || task==="checkvalve"){
          trial.paintedEnds=Math.min(...physical.map(p=>p.paintedEnds));
          const spans=physical.map(p=>p.springSpan);
          trial.springCycle=spans.length>=3 && spans.every(n=>n>0) && trial.paintedEnds===2 &&
            Math.abs(spans.at(-1)-spans[0])<.2 && Math.min(...spans)<spans[0]-.5;
        }
        // Endpoint pulses do not count. Transfers need an observed shared
        // world transform on the actors AND the lane during one cue.
        trial.spatialCamera=trial.courierTravel===undefined?new Set(physical.map(p=>p.camera)).size>1:trial.sharedLens===true;
        if(task==="lift"){
          trial.surfaceContacts=Math.min(...physical.map(p=>p.surfaceContacts));
          trial.suspended=physical.length===4 && physical.every((p,i)=>p.contacts>=2 &&
            p.drop>0 && (!i || p.drop<physical[i-1].drop));
        }
        if(task==="relay" && physical.every(p=>typeof p.closed==="boolean"))
          trial.contactStates=physical.map(p=>p.closed);
        trial.changingPaths=physical[0].paths.filter((d,k)=>physical.some(p=>p.paths[k]!==d)).length;
        if(physical[0].turns.length){
          trial.turningAssemblies=physical[0].turns.filter((a,k)=>physical.some(p=>p.turns[k]!==a)).length;
          if(["belt","friction"].includes(task) && trial.turningAssemblies===2 && physical.every(p=>p.radii)){
            trial.driveContact=physical.every(p=>task==="belt"?p.wrap===true:p.touch===true);
            if(task==="belt")trial.beltLabelsClear=physical.every(p=>p.clearLabels===true);
            // SVG angles wrap at a full revolution. Compare modulo 360
            // using changes from the first pose of each wheel.
            trial.driveRatio=physical.every(p=>{
              const [a,b]=p.turns.map((deg,j)=>deg-physical[0].turns[j]);
              const [r,s]=p.radii;
              const error=b-(task==="belt"?1:-1)*a*r/s;
              return Math.abs(error-3600*Math.round(error/3600))<6;
            });
          }
          if(task==="impeller" || task==="blower"){
            if(physical.at(-1).arrived!==undefined){
              trial.outletHit=physical.at(-1).arrived;
              if(physical.at(-1).inside!==undefined){
                trial.trailContained=physical.at(-1).inside;
                trial.trailAttached=physical.every(p=>p.attached);
              }
              if(physical.every(p=>p.markerSize!==undefined))
                trial.minimumTracerPx=Math.min(...physical.map(p=>p.markerSize));
            }
          }
          if(["gate","drawbridge","conveyor","damper"].includes(task)){
            if(task!=="damper")trial.groundedCues=physical.filter(p=>p.grounded).length;
            const first=physical[0].armLabel;
            trial.uprightMovingLabel=physical.every(p=>p.armLabel?.upright) &&
              physical.some(p=>p.turns[0]!==physical[0].turns[0] &&
                Math.hypot(p.armLabel.x-first.x,p.armLabel.y-first.y)>5);
          }
          trial.bearingAligned=physical.every(p=>p.aligned);
          trial.radialCopies=physical[0].copies;
        }
        trial.customMotion=trial.changingPaths>0 || (trial.moving??0)>0 || (trial.turningAssemblies??0)>0 || !!trial.courierTravel;
      }
      if(physical.length){
        trial.namedBodies=Math.min(...physical.map(p=>p.names));
        if(trial.namedBodies>=2){
          trial.connectedPorts=Math.min(...ports.map(p=>p.length));
          trial.slopedLinks=Math.min(...physical.map(p=>p.sloped));
        }
        if(physical.some(p=>p.interior!==null))trial.containedInsets=physical.every(p=>p.interior===true);
      }
      if(task==="cooling")trial.litSubject=thermal.length===4 && thermal.every(Boolean) && new Set(thermal).size===4;
      if(task==="rotary")trial.alignedAxle=axles.length===4 && axles.every(Boolean);
      if(task==="optics"){
        trial.sameBeamColor=physical.length===4 && physical.every(p=>p.sameInk);
        trial.connectedPorts=ports.length===4?Math.min(...ports.map(p=>p.length)):0;
        trial.powerMatched=geometry.length===4 && geometry.every((f,i)=>
          Math.abs(f.find(m=>m[0]==="art-span1_0")?.[4]-(.5+6.5/2**i))<.01);
      }
      const movingAcrossCues=frames=>(frames[0]??[]).filter(([id,x,y=0])=>{
        const samples=frames.map(rows=>rows.find(r=>r[0]===id));
        return samples.every(Boolean) && samples.some(([,a,b=0])=>Math.hypot(a-x,b-y)>1);
      }).length;
      if(task==="cart")trial.rollingContacts=movingAcrossCues(contacts);
      if(task==="transfer")trial.routedMarkers=movingAcrossCues(tracers);
      console.log("Readings by cue and view",JSON.stringify(samples));
    }
    if(process.env.DYUI_CAPTURE_SCENE==="1" && trial.cues){
      phase="capture";
      await page.locator("section.field").screenshot({path:"target/"+trial.id+".png"});
    }
  }
}catch(error){
  console.error("Trial stopped during",phase,error?.name);
  if(page && !page.isClosed())console.error("View status",await page.evaluate(()=>({
    focused:document.hasFocus(),surface:document.querySelector(".workspace")?.dataset.surface,
    error:!!document.querySelector('[role="alert"]'),busy:!!document.querySelector('[aria-label="Cancel request"]'),
    cues:document.querySelectorAll(".cinematic .cue-list button").length,
    inert:!!document.querySelector(".cinematic[inert]"),
    phase:document.querySelector(".motion-layer")?.dataset.phase,
    blocked:!!document.querySelector(".field [role=alert] button"),
    disabled:document.querySelector(".cinematic .cue-list button")?.disabled,
    metrics:performance.getEntriesByName("dyui:turn").length
  })).catch(()=>"unavailable"));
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
  if(child.exitCode!==null){
    const remaining=staged().filter(n=>!existing.has(n)).length;
    console.log("New temporary worker folders after exit",remaining);
    if(remaining)process.exitCode=1;
  }
}
