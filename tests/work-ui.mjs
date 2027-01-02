import assert from "node:assert/strict";
import {build} from "esbuild";
import {chromium} from "playwright-core";
import {readFileSync} from "node:fs";
import viteConfig from "../apps/desktop/vite.config.mjs";

const bundle=await build({bundle:true,write:false,outdir:"target/work-ui",jsx:"automatic",define:{"process.env.NODE_ENV":'"production"'},
  stdin:{resolveDir:process.cwd(),loader:"tsx",contents:
    `import {createRoot} from "react-dom/client";
    import {ProjectAgent} from "./apps/desktop/src/ProjectAgent";
    import {ResearchPermission} from "./apps/desktop/src/ResearchPermission";
    const modal=createRoot(document.body.appendChild(document.createElement("div")));
    window.requestResearch=()=>modal.render(<ResearchPermission subject="planetary gearbox" choose={v=>{window.choice=v;modal.render(null);}}/>);
    createRoot(document.getElementById("root")).render(<ProjectAgent view="view" disabled={false} onDirty={dirty=>window.edited=dirty} visualize={text=>window.brief=text}/>);`}});
const browser=await chromium.launch({channel:process.env.DYUI_BROWSER||"msedge",headless:true});
try{
  const page=await browser.newPage({viewport:{width:420,height:800}});
  page.setDefaultTimeout(8000);
  await page.setContent('<main class="workspace" data-surface="work"><div class="desk-work"><div id="root"></div></div></main>');
  await page.addStyleTag({content:readFileSync("apps/desktop/src/desktop.css","utf8")});
  await page.addStyleTag({content:readFileSync("apps/desktop/src/style.css","utf8")});
  await page.evaluate(()=>{
    window.__TAURI_INTERNALS__={transformCallback:()=>1,invoke:async(command,args)=>{
      if(command==="work_reference"){
        window.searchArgs=args;
        return [{title:"Fibre",url:"https://en.wikipedia.org/w/index.php?oldid=12",extract:"Unapproved raw extract"}];
      }
      if(command==="work_folder")return {token:"local",folder:"D:\\books",native:true,model:"test-model"};
      if(command==="work_reply"){
        window.lastReply=args;
        if(args.id==="list"){
          window.finish({type:"result",tools:["check_status"]});return;
        }
        if(args.id==="model:run"){
          for(const phase of ["modelQueued","switching","switched","confirmed"])
            window.channel.onmessage({type:"activity",phase,text:phase==="confirmed"?"ID 2 · "+args.answer:args.answer});
          return;
        }
        window.finish({type:"result",sessions:[{id:"x",title:"Test"}],id:"x",turns:[{prompt:"Test",answer:"Done"}]});
        return;
      }
      if(args.request.action==="git")return {type:"result",git:args.request.path==="Staged:design.txt"?
        {patch:"+Project notes"}:{branch:"main",items:[{path:"design.txt",side:"Staged",code:"A"}],total:1,hidden:0}};
      if(args.request.action==="inspect")return {type:"result",file:args.request.path==="."?
        {path:".",entries:[{name:"design.txt",directory:false}]}:{path:"design.txt",text:"Project notes"}};
      if(args.request.action==="task"){
        await new Promise(resolve=>setTimeout(resolve,100));
        const task=args.request.task;
        if(task.action==="add")window.task={id:"t",title:task.title,done:0};
        else if(task.action==="toggle")window.task.done=1-window.task.done;
        else window.task=null;
        return {type:"result",tasks:window.task?[window.task]:[]};
      }
      if(args.request.action==="history")return {type:"result",sessions:[],turns:[]};
      window.lastRequest=args.request;
      window.channel=args.events;
      if(args.request.action==="connect"){
        args.events.onmessage({type:"approval",name:"mcp",detail:"List tools",id:"list"});
        return new Promise(resolve=>window.finish=resolve);
      }
      if(args.request.action==="organize"){
        const {title,tag,archived}=args.request.labels;
        return {type:"result",sessions:[{id:"x",title,tag,archived:Number(archived)}],id:"x",turns:[]};
      }
      args.events.onmessage({type:"status",calls:1,run:"run"});
      args.events.onmessage({type:"activity",phase:"todos",text:"completed · Inspect\nin_progress · Review"});
      args.events.onmessage({type:"activity",phase:"answer",text:"Reviewing"});
      args.events.onmessage({type:"approval",name:"edit",detail:"readme.md",before:"first",after:"second",id:"change"});
      return new Promise(resolve=>window.finish=resolve);
    }};
  });
  for(const f of bundle.outputFiles)if(f.path.endsWith(".css"))await page.addStyleTag({content:f.text});
  for(const f of bundle.outputFiles)if(f.path.endsWith(".js"))await page.addScriptTag({content:f.text});
  // Test the packaged style policy after loading the harness's static CSS.
  const bundled=viteConfig.plugins.find(p=>p.name==="isolated-diagrams")
    .transformIndexHtml(readFileSync("apps/desktop/index.html","utf8"),{});
  assert.equal(bundled.match(/__TAURI_STYLE_NONCE__/g)?.length,1);
  const blocked=await page.evaluate(html=>{
    const doc=new DOMParser().parseFromString(html,"text/html");
    const policy=doc.querySelector("meta[http-equiv='Content-Security-Policy']");
    const active=document.createElement("meta");
    active.httpEquiv=policy.httpEquiv;
    active.id=policy.id;
    active.content=policy.content;
    document.head.append(active);
    const probe=document.createElement("style");
    probe.textContent=":root {--test:1}";
    document.head.append(probe);
    const denied=!probe.sheet;
    probe.remove();
    return denied;
  },bundled.replace("__TAURI_STYLE_NONCE__","1580029363767369321"));
  assert.ok(blocked,"Bundled policy must still block arbitrary inline styles");
  const button=name=>page.getByRole("button",{name,exact:true});
  const dialog=page.getByRole("dialog",{name:"Check a public reference?"});
  for(const decision of ["Escape","Continue without search","Allow this search"]){
    await page.evaluate(()=>window.requestResearch());
    await dialog.waitFor();
    assert.equal(await dialog.locator("blockquote").innerText(),"planetary gearbox");
    assert.ok(await dialog.evaluate(node=>node.scrollWidth<=node.clientWidth+1));
    if(decision==="Escape")await page.keyboard.press("Escape");
    else await button(decision).click();
    await dialog.waitFor({state:"hidden"});
    assert.equal(await page.evaluate(()=>window.choice),decision==="Allow this search");
  }
  await button("Research a visual").click();
  await page.getByLabel("Public subject").fill("Fibre");
  await button("Search public sources").click();
  await page.getByText("Fibre",{exact:true}).click();
  await button("Use Fibre").click();
  await page.getByLabel("Observation",{exact:true}).fill("Thin inner core");
  await page.getByLabel("Visual question").fill("How does light travel?");
  assert.equal(await page.evaluate(()=>window.brief),undefined);
  await button("Move to Chat draft").click();
  assert.deepEqual(await page.evaluate(()=>window.searchArgs),{view:"view",query:"Fibre"});
  assert.equal(await page.evaluate(()=>window.brief),"How does light travel?\n\nVisual reference v1\nFibre https://en.wikipedia.org/w/index.php?oldid=12\nThin inner core");
  await page.evaluate(()=>delete window.brief);
  await button("Choose folder").click();
  await button("Plan a visual").click();
  assert.match(await page.getByLabel("Project request").inputValue(),/read only/i);
  assert.equal(await page.getByLabel("Project permissions").inputValue(),"read");
  await page.getByLabel("Project request").fill("");
  await button("Git").click();
  await button("Staged design.txt").click();
  assert.match(await page.getByLabel("Git diff").innerText(),/\+Project notes/);
  await button("← Working tree").click();
  await button("Terminal").click();
  assert.ok(await button("Start terminal").isDisabled());
  await button("Interactive").click();
  const term=page.locator(".wi-pty .xterm");
  await term.waitFor();
  assert.equal(await term.evaluate(el=>getComputedStyle(el).padding),"0px");
  assert.ok(await term.locator("style").evaluateAll(nodes=>nodes.length>0 && nodes.every(node=>node.sheet)));
  assert.equal(await term.locator(".xterm-rows").evaluate(rows=>getComputedStyle(rows).color),"rgb(231, 239, 255)");
  await button("Files").click();
  await button("design.txt").click();
  await page.getByText("Project notes").waitFor();
  await button("Add path to prompt").click();
  assert.match(await page.getByLabel("Project request").inputValue(),/design.txt/);
  await button("Agents").click();
  await page.getByText(/No delegation recorded/).waitFor();
  await button("Close inspector").click();
  const permissions=page.getByLabel("Project permissions");
  assert.equal(await permissions.inputValue(),"read");
  await permissions.selectOption("approve");
  await button("Files").click();
  if(!await button("Edit file").isVisible())await button("design.txt").click();
  await button("Edit file").click();
  const code=page.getByLabel("Edit design.txt");
  assert.equal(await page.locator(".cm-editor").evaluate(el=>getComputedStyle(el).display),"flex");
  await code.click();await page.keyboard.press("Control+a");await page.keyboard.insertText("Updated notes");
  await page.getByRole("button",{name:"Revert block"}).first().click();
  assert.match(await code.innerText(),/Project notes/);
  await code.click();await page.keyboard.press("Control+a");await page.keyboard.insertText("Updated notes");
  await page.getByLabel("New file path").fill("draft.md");
  await button("New").click();
  await page.getByLabel("Edit draft.md").click();await page.keyboard.insertText("Second draft");
  assert.ok(await button("Review edits (2)").isEnabled());
  await button("Git").click();
  await button("Editor").click();
  assert.match(await page.getByLabel("Edit draft.md").innerText(),/Second draft/);
  await button("Close inspector").click();
  await button("Switch model").click();
  await page.getByLabel("Model ID").fill("different-model");
  await button("Use model").click();
  await page.getByLabel("Project request").fill("Keep my draft");
  await button("Agent settings").click();
  await page.getByLabel("Specialists").check();
  await page.getByLabel("Local plugin").fill("trees");
  await page.getByLabel("HTTPS MCP endpoint").fill("https://tools.example.org/mcp");
  await page.getByLabel("Sign in with OAuth").check();
  await button("Test connection").click();
  await page.getByText(/Only list tools/).waitFor();
  assert.equal(await page.evaluate(()=>window.lastRequest.prompt),null);
  assert.equal(await page.evaluate(()=>window.lastRequest.oauth),"");
  await button("Allow once").click();
  await page.getByText(/MCP checked/).click();
  await page.getByText("check_status").waitFor();
  assert.equal(await page.getByLabel("Project request").inputValue(),"Keep my draft");
  assert.equal(await page.evaluate(()=>window.lastReply.id),"list");
  await page.getByLabel("Project request").fill("Test");
  await button("Run in project").click();
  await page.getByText("Reviewing").waitFor();
  await page.getByText("− first",{exact:true}).waitFor();
  await page.getByText("+ second",{exact:true}).waitFor();
  await page.getByText("Full comparison").click();
  await page.getByText("first",{exact:true}).waitFor();
  await page.getByText("second",{exact:true}).waitFor();
  await page.getByText(/1 of 2/).waitFor();
  assert.equal(await page.evaluate(()=>window.lastReply.id),"list");
  await button("Switch model").click();
  assert.equal(await button("Switch on next request").isDisabled(),true);
  await page.getByLabel("Model ID").fill("next-model");
  await button("Switch on next request").click();
  await page.getByText("Run activity",{exact:false}).click();
  await page.locator(".pa-plan li").filter({hasText:"Provider confirmed · ID 2 · next-model"}).waitFor();
  assert.equal(await button("Switch model").getAttribute("title"),"next-model");
  assert.deepEqual(await page.evaluate(()=>window.lastReply),{id:"model:run",answer:"next-model",token:"local"});
  assert.equal(await page.evaluate(()=>window.lastRequest.specialists),true);
  assert.equal(await page.evaluate(()=>window.lastRequest.model),"different-model");
  assert.equal(await page.evaluate(()=>window.lastRequest.plugin),"trees");
  await button("Decline").click();
  await page.locator(".pa-turn").getByText("Done",{exact:true}).waitFor();
  assert.ok(await button("Visualize in Chat").isDisabled());
  assert.equal(await page.evaluate(()=>window.edited),true);
  await button("Editor").click();
  for(let i=0;i<2;i++){
    await button("Close file").click();
    await button("Discard changes").click();
    assert.equal(await page.evaluate(()=>window.edited),i===0);
  }
  await button("Close inspector").click();
  await button("Visualize in Chat").click();
  assert.match(await page.getByLabel("Visual brief").inputValue(),/Done/);
  await page.getByLabel("Visual brief").fill("How does the retry queue work?");
  assert.equal(await page.evaluate(()=>window.brief),undefined);
  await button("Move to Chat draft").click();
  assert.equal(await page.evaluate(()=>window.brief),"How does the retry queue work?");
  assert.deepEqual(await page.evaluate(()=>window.lastReply),{id:"change",answer:null,token:"local"});
  await page.getByLabel("Project request").fill("Test");
  await button("Run in project").click();
  await button("Allow once").click();
  await button("Stop").waitFor({state:"hidden"});
  assert.equal(await page.evaluate(()=>window.lastReply.answer),"yes");
  await button("Tasks").click();
  await page.getByLabel("New task").fill("Check dates");
  await button("Add").click();
  await page.getByLabel("Check dates",{exact:true}).waitFor();
  await page.getByLabel("Check dates",{exact:true}).click();
  await page.getByRole("checkbox",{name:"Check dates",checked:true}).waitFor();
  await button("Remove Check dates").click();
  await page.getByLabel("Check dates",{exact:true}).waitFor({state:"hidden"});
  await button("Close inspector").click();
  await button("Manage session").click();
  await page.getByLabel("Title",{exact:true}).fill("Research files");
  await page.getByLabel("Tag",{exact:true}).fill("field");
  await page.getByLabel("Archived",{exact:true}).check();
  await button("Save details").click();
  await button("Save details").waitFor({state:"hidden"});
  assert.equal(await page.getByLabel("Project request").isDisabled(),true);
  assert.match(await page.getByLabel("Project agent session").innerText(),/Archived · Research files · field/);
  await button("Manage session").click();
  await page.getByLabel("Archived",{exact:true}).uncheck();
  await button("Save details").click();
  await button("Save details").waitFor({state:"hidden"});
  assert.equal(await page.getByLabel("Project request").isEnabled(),true);
  assert.ok(await page.locator(".project-agent").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  console.log("Work permissions, approval, refusal, streaming, session management and narrow layout passed");
}finally{await browser.close();}
