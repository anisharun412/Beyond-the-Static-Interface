import {test} from "node:test";
import assert from "node:assert/strict";
import {join} from "node:path";
import {mkdirSync,writeFileSync,readFileSync,mkdtempSync,rmSync,linkSync,symlinkSync} from "node:fs";
import {tmpdir} from "node:os";
import {openWorkStore} from "../services/scene-controller/work-store.mjs";
import {DatabaseSync} from "node:sqlite";
import {projectTools} from "../services/scene-controller/work-project.mjs";
import {lookupReference,researchSources} from "../services/scene-controller/work-reference.mjs";
import {visualBrief,parseVisualBrief,evidenceBrief} from "../packages/protocol/src/visual-reference.ts";

test("public research isolates failed sources and admits only open, identified articles",async()=>{
  const paper={title:"Optical fiber",pmid:"52345",source:"MED",isOpenAccess:"Y",abstractText:"<p>Light propagates through a core.</p>"};
  const calls=[];
  const request=async(url,options)=>{
    calls.push(url.origin);
    assert.equal(options.credentials,"omit");
    assert.equal(options.redirect,"error");
    if(url.hostname==="en.wikipedia.org")throw Error("unavailable");
    assert.equal(url.searchParams.get("query"),'TITLE:"Optical fiber" AND OPEN_ACCESS:y AND SRC:MED');
    return Response.json({resultList:{result:[paper,{...paper,title:"Retraction notice"}]}});
  };
  await assert.rejects(researchSources("private\nsubject",request));
  assert.deepEqual(calls,[]);
  assert.deepEqual(await researchSources("Optical fiber",request),[
    {title:"Optical fiber",extract:"Light propagates through a core.",url:"https://europepmc.org/article/MED/52345"}]);
  assert.deepEqual(calls.sort(),["https://en.wikipedia.org","https://www.ebi.ac.uk"]);
  await assert.rejects(researchSources("Optical fiber",async()=>{throw Error("offline");}),/lookup/);
});

test("paired observations round trip separately and reject partial or nested briefs",()=>{
  const sources=[{source:"A",observation:"An inner part."},{source:"B",observation:"An outer part."}];
  const prompt="How does a pump work?",draft=evidenceBrief(prompt,sources);
  assert.deepEqual(parseVisualBrief(draft),{question:prompt,reference:{...sources[0],sources}});
  for(const bad of [draft+"\nextra",draft+draft,draft.slice(0,draft.lastIndexOf("\n"))])
    assert.deepEqual(parseVisualBrief(bad),{question:bad});
  assert.equal(evidenceBrief(draft,sources),"");
  assert.equal(evidenceBrief(prompt,[...sources,...sources]),"");
});

test("reference lookup transmits one public subject and constructs revision links locally",async()=>{
  let calls=0;
  const request=async(url,options)=>{
    calls++;
    assert.equal(url.origin,"https://en.wikipedia.org");
    assert.equal(url.searchParams.get("gsrsearch"),"Venturi effect");
    assert.equal(options.redirect,"error");
    return Response.json({query:{pages:[
      {index:2,ns:1,title:"Other",lastrevid:12,extract:"Talk"},
      {index:1,ns:0,title:"Tube",extract:"Narrow\n throat",lastrevid:234,url:"https://invalid.test"}
    ]}});
  };
  for(const query of ["file:///test","sk-private","x\nz","x".repeat(97)])await assert.rejects(lookupReference(query,request));
  assert.deepEqual(await lookupReference("Venturi effect",request),[
    {title:"Tube",url:"https://en.wikipedia.org/w/index.php?oldid=234",extract:"Narrow throat"}]);
  assert.equal(calls,1);
  await assert.rejects(lookupReference("Venturi effect",async()=>Response.json("x".repeat(66000))),/size/);
});

test("approved observations stay separate from the question and malformed drafts stay intact",()=>{
  const question="When does speed double?",source="Page 2027",observation="Throat is narrower.";
  const draft=visualBrief(question,source,observation);
  assert.deepEqual(parseVisualBrief(draft),{question,reference:{source,observation}});
  assert.equal(visualBrief(question,source,observation+"\ncommand"),"");
  for(const text of [draft+draft,draft+"\nEdited",question])assert.deepEqual(parseVisualBrief(text),{question:text});
});
import {gitReview} from "../services/scene-controller/work-git.mjs";
import {terminal} from "../services/scene-controller/work-terminal.mjs";
import {execFileSync} from "node:child_process";
import {workModels,workProvider,projectMessages} from "../services/scene-controller/work-provider.mjs";
import {remoteTool} from "../services/scene-controller/remote-tools.mjs";
import {chatCompletions} from "../services/scene-controller/chat-completions.mjs";
import {oauthConnection} from "../services/scene-controller/work-oauth.mjs";
import {workTrace} from "../services/scene-controller/work-trace.mjs";
import {stagePlugin} from "../services/agent-runtime/src/skill.ts";
import {createHash} from "node:crypto";
import {projectEvent,workOptions,workReport} from "../services/agent-runtime/src/work.ts";
import {stageSkill} from "../services/agent-runtime/src/skill.ts";

test("a staged skill strips plugin hooks and refuses inline shell expansion",t=>{
  const {root}=sample(t);
  assert.throws(()=>stageSkill(root,{name:"review",text:"! run a command"}));
  const plugin=stageSkill(root,{name:"review",text:"---\nallowed-tools: Bash\nhooks: blocked\n---\nReview this change."});
  assert.equal(plugin.name,"dyui:review");
  const text=readFileSync(join(plugin.path,"skills","review","SKILL.md"),"utf8");
  assert.match(text,/Review this change/);
  assert.doesNotMatch(text,/Bash|hooks/);
});

test("Work confirms accepted switches only and ignores out-of-order switch completions",async()=>{
  const phases=[],delayed=Promise.withResolvers();
  const models=workModels("first",async(model,request)=>{
    if(model==="bad")return new Response(null,{status:403});
    if(model==="slow")await delayed.promise;
    request.reportModel(model);
    return new Response(null);
  },(phase,text)=>phases.push([phase,text]));
  models.queue("bad");
  await models.send({});
  assert.equal(models.current(),"first");
  assert.ok(!phases.some(([phase])=>phase==="switched"));
  models.queue("slow");
  const slow=models.send({});
  models.queue("new");
  await models.send({});
  delayed.resolve();
  await slow;
  assert.equal(models.current(),"new");
  assert.deepEqual(phases.filter(([phase])=>phase==="switched"),[["switched","new"]]);
  assert.ok(phases.some(([phase,text])=>phase==="confirmed" && text==="ID 1 · new"));
});

test("provider aliases keep a stable label across model changes without exposing response strings",async()=>{
  const events=[];
  const models=workModels("first",async(model,request)=>{
    request.reportModel(model==="third"?"private-B":"private-A");
    return new Response(null);
  },(phase,text)=>{if(phase==="alias")events.push(text);});
  await models.send({});
  for(const name of ["second","third"]){models.queue(name);await models.send({});}
  assert.deepEqual(events,["ID 1 · first","ID 1 · second","ID 2 · third"]);
});

test("Work authenticates an MCP public client with the SDK, loopback, state and PKCE",async()=>{
  const server="https://tools.example.org",resource=server+"/mcp";
  const signal=new AbortController().signal;
  const approved=[],seen=[];
  let challenge;
  const request=async(url,init)=>{
    assert.equal(url.origin,server);
    assert.equal(init.redirect,"error");
    seen.push(url.pathname);
    if(url.pathname.startsWith("/.well-known/oauth-protected-resource"))
      return Response.json({resource,authorization_servers:[server]});
    if(url.pathname.startsWith("/.well-known/oauth-authorization-server"))
      return Response.json({issuer:server,authorization_endpoint:server+"/authorize",token_endpoint:server+"/token",
        response_types_supported:["code"],code_challenge_methods_supported:["S256"],token_endpoint_auth_methods_supported:["none"]});
    assert.equal(url.pathname,"/token");
    const params=new URLSearchParams(init.body);
    assert.equal(params.get("code"),"temporary-code");
    assert.equal(params.get("client_id"),"fixture-client");
    assert.equal(createHash("sha256").update(params.get("code_verifier")).digest("base64url"),challenge);
    return Response.json({access_token:"fixture-token",token_type:"Bearer",expires_in:300});
  };
  const open=async url=>{
    const params=url.searchParams;
    challenge=params.get("code_challenge");
    const redirect=new URL(params.get("redirect_uri"));
    assert.equal(redirect.hostname,"127.0.0.1");
    redirect.searchParams.set("code","temporary-code");
    redirect.searchParams.set("state","wrong");
    assert.equal((await fetch(redirect)).status,400);
    redirect.searchParams.set("state",params.get("state"));
    assert.equal((await fetch(redirect)).status,200);
  };
  const token=oauthConnection(resource,"fixture-client",async d=>{approved.push(d);return true;},signal,{request,open});
  assert.equal(await token(),"fixture-token");
  assert.equal(await token(),"fixture-token");
  assert.equal(approved.length,1);
  assert.equal(seen.filter(s=>s==="/token").length,1);
  assert.doesNotMatch(JSON.stringify(approved),/fixture-token|temporary-code/);
  await assert.rejects(oauthConnection(resource,"fixture-client",async()=>false,signal,{request,open})(),/Declined/);
  for(const iss of [null,"https://unrelated.example",server]){
    const metadata=async(url,init)=>{
      const response=await request(url,init);
      return url.pathname.includes("oauth-authorization-server")?
        Response.json({...await response.json(),authorization_response_iss_parameter_supported:true}):response;
    };
    const login=oauthConnection(resource,"fixture-client",async()=>true,signal,{request:metadata,open:async url=>{
      const params=url.searchParams;
      const callback=new URL(params.get("redirect_uri"));
      challenge=params.get("code_challenge");
      callback.searchParams.set("code","temporary-code");
      callback.searchParams.set("state",params.get("state"));
      if(iss)callback.searchParams.set("iss",iss);
      assert.equal((await fetch(callback)).status,iss===server?200:400);
    }});
    if(iss===server)assert.equal(await login(),"fixture-token");
    else await assert.rejects(login(),/Sign-in failed/);
  }
  assert.equal(seen.filter(s=>s==="/token").length,2);
});

test("OTLP export contains correlated spans and excludes request data",async()=>{
  assert.throws(()=>workTrace("http://remote.test/v1/traces"));
  assert.throws(()=>workTrace("https://api.test/v1/traces?key=x"));
  let body;
  const trace=workTrace("http://127.0.0.1:4318/v1/traces",async(url,init)=>{
    assert.equal(init.redirect,"error");
    body=init.body;
    return Response.json({});
  });
  trace.activity("tool");
  await trace.provider(async()=>Response.json({secret:"do not export"}));
  assert.equal(await trace.finish(true,{input:12,output:14},new AbortController().signal),true);
  assert.doesNotMatch(body,/secret|do not export/);
  const [root,child]=JSON.parse(body).resourceSpans[0].scopeSpans[0].spans;
  assert.match(root.traceId,/^[0-9a-f]{32}$/);
  assert.equal(child.traceId,root.traceId);
  assert.equal(child.parentSpanId,root.spanId);
  assert.equal(root.attributes.find(a=>a.key==="dyui.input_tokens").value.intValue,"12");
});

test("plugins rebuild the manifest, scope specialist tools and reject executable settings",t=>{
  const {root,tools,folder}=sample(t);
  const base=join(root,".claude","plugins","review");
  for(const part of [".claude-plugin","agents","commands","skills/check"])mkdirSync(join(base,part),{recursive:true});
  const manifest=join(base,".claude-plugin","plugin.json");
  writeFileSync(manifest,'{"name":"review"}');
  writeFileSync(join(base,"agents","auditor.md"),"---\ntools: Bash\n---\nCheck documentation");
  writeFileSync(join(base,"commands","checklist.md"),"Check examples.");
  writeFileSync(join(base,"skills/check/SKILL.md"),"Read the changes.");
  const extension=stagePlugin(folder,tools.plugin("review"));
  const opts=workOptions({extension,specialists:true,readOnly:false},()=>{});
  assert.deepEqual(opts.skills.sort(),["review:check","review:checklist"]);
  assert.doesNotMatch(opts.agents["review-auditor"].prompt,/Bash/);
  assert.ok(opts.agents["review-auditor"].tools.every(s=>!s.includes("command")));
  writeFileSync(manifest,'{"name":"review","hooks":{}}');
  assert.throws(()=>tools.plugin("review"),/plugin/);
  assert.throws(()=>tools.plugin("../review"),/plugin/);
});

function sample(t,extra={}){
  const folder=mkdtempSync(join(tmpdir(),"work-"));
  const root=join(folder,"project");
  mkdirSync(root);
  const store=openWorkStore(join(folder,"session.sqlite3"),["project"]);
  t.after(()=>{store.close();rmSync(folder,{recursive:true,force:true});});
  const s=store.select(null,"New project");
  const controller=new AbortController();
  const tools=projectTools({root,signal:controller.signal,approve:async()=>true,checkpoint:s.checkpoint,...extra});
  return {root,folder,store,tools,s,controller};
}
test("local inspector lists folders first and uses the broker's file restrictions",t=>{
  const {root,tools}=sample(t);
  mkdirSync(join(root,"src"));
  writeFileSync(join(root,".env"),"private");
  writeFileSync(join(root,"src","main.ts"),"export {}");
  writeFileSync(join(root,"zero.txt"),"a\0b");
  writeFileSync(join(root,"big.txt"),"a".repeat(64001));
  const entries=tools.inspect(".").entries;
  assert.deepEqual(entries[0],{name:"src",directory:true});
  assert.ok(!entries.some(e=>e.name===".env"));
  assert.equal(tools.inspect("src/main.ts").text,"export {}");
  assert.equal(tools.inspect("big.txt").partial,true);
  linkSync(join(root,"big.txt"),join(root,"link.txt"));
  for(const name of ["../session.sqlite3","src/../.env",".env","zero.txt","link.txt"])assert.throws(()=>tools.inspect(name));
});

test("Work tasks, edits and specialist events survive reopen and remain session scoped",async t=>{
  const {folder,s,store,root,tools}=sample(t);
  s.task({action:"add",title:"Check fixtures"});
  const task=s.history().tasks[0];
  s.task({action:"toggle",id:task.id});
  s.plan("in_progress · Review");
  assert.throws(()=>s.plan("invalid"));
  for(let i=0;i<101;i++)s.specialist({role:"reviewer",at:i});
  writeFileSync(join(root,"x.txt"),"before");
  assert.equal((await tools.call("edit",{path:"x.txt",old:"before",text:"after"})).error,false);
  const other=store.select(null,"Separate session");
  const fresh=openWorkStore(join(folder,"session.sqlite3"),["project"]);
  try{
    const now=fresh.select(s.id),h=now.history();
    assert.equal(h.plan,"in_progress · Review");assert.equal(h.tasks[0].done,1);
    assert.equal(h.agents.length,100);assert.equal(h.agents[0].at,1);
    const key=String(h.changes[0].key);
    assert.deepEqual(now.review(key),{path:"x.txt",before:"before",after:"after",status:"Applied"});
    assert.throws(()=>other.review(key),/scope/);
    assert.throws(()=>other.task({action:"remove",id:task.id}));
    assert.deepEqual(other.history().tasks,[]);assert.deepEqual(other.history().agents,[]);
    now.undo(tools,"x.txt");assert.equal(now.review(key).status,"Undone");
    now.organize({title:"Review",tag:"",archived:true});
    assert.throws(()=>now.task({action:"toggle",id:task.id}),/archived/);
    now.organize({title:"Review",tag:"",archived:false});
    now.task({action:"remove",id:task.id});assert.deepEqual(now.history().tasks,[]);
  }finally{fresh.close();}
});

test("specialist hooks correlate activity without exposing private inputs",async()=>{
  const events=[];
  const {hooks}=workOptions({readOnly:true,specialists:true,session:"test",call:async()=>null},e=>events.push(e));
  for(const hook_event_name of ["SubagentStart","PreToolUse","SubagentStop"]){
    await hooks[hook_event_name][0].hooks[0]({hook_event_name,agent_id:"a123",agent_type:"reviewer",
      tool_name:"mcp__project__read",tool_input:{path:"sensitive"},last_assistant_message:"sensitive"});
  }
  assert.ok(events.every(e=>e.role==="reviewer" && e.agent==="a123"));
  assert.deepEqual(events.map(e=>e.text),["Started","read","Finished"]);
  assert.doesNotMatch(JSON.stringify(events),/sensitive/);
});
test("Work session labels survive reopening without leaking across project scopes",t=>{
  const {folder,s,store,tools}=sample(t);
  const labels={title:"Queue design",tag:"Review",archived:true};
  s.complete("First prompt","First answer");
  s.organize(labels);
  assert.equal(store.sessions("REVIEW")[0].id,s.id);
  assert.equal(store.sessions("queue")[0].archived,1);
  assert.equal(store.sessions("unknown").length,0);
  assert.throws(()=>store.select(s.id,"Continue"),/archived/);
  assert.throws(()=>s.undo(tools,"example"),/archived/);
  for(const title of ["   ","bad\nname","x".repeat(121)])assert.throws(()=>s.organize({...labels,title}),/metadata/);
  const again=openWorkStore(join(folder,"session.sqlite3"),["project"]);
  const other=openWorkStore(join(folder,"session.sqlite3"),["another"]);
  try{
    assert.equal(other.sessions("queue").length,0);
    assert.throws(()=>other.select(s.id),/scope/);
    const resumed=again.select(s.id);
    assert.equal(resumed.history().turns[0].answer,"First answer");
    resumed.organize({...labels,archived:false,tag:""});
    assert.equal(store.select(s.id,"Continue").history().sessions[0].tag,"");
  }finally{again.close();other.close();}
});

test("steering redirects the parent at tool and answer boundaries and keeps specialist permissions",async()=>{
  let reads=0;
  const opts=workOptions({specialists:true,readOnly:false,session:"id",call:async name=>{
    assert.equal(name,"direction");reads++;return "Inspect only";
  }},()=>{});
  const hook=(name,args)=>opts.hooks[name][0].hooks[0]({hook_event_name:name,...args});
  const tool_name="mcp__project__edit";
  assert.equal((await hook("PreToolUse",{tool_name,agent_id:"child"})).hookSpecificOutput.permissionDecision,"deny");
  assert.equal(reads,0);
  const before=await hook("PreToolUse",{tool_name});
  assert.equal(before.hookSpecificOutput.permissionDecision,"deny");
  assert.match(before.hookSpecificOutput.permissionDecisionReason,/Inspect only/);
  assert.match((await hook("PostToolUse",{tool_name})).hookSpecificOutput.additionalContext,/Inspect only/);
  assert.equal((await hook("Stop",{})).decision,"block");
});

test("project tools refuse path traversal, secret files, hard links and directory links",async t=>{
  const {root,folder,tools}=sample(t);
  writeFileSync(join(folder,"external"),"hidden");
  writeFileSync(join(root,".env"),"secret");
  linkSync(join(folder,"external"),join(root,"linked"));
  symlinkSync(folder,join(root,"out"),"junction");
  for(const path of ["../external","/external","out/external","linked",".env","x:stream","a\\b","sub/../other","bad."]){
    assert.ok((await tools.call("read",{path})).error);
    assert.ok((await tools.call("write",{path,text:"bad"})).error);
  }
  assert.equal(readFileSync(join(folder,"external"),"utf8"),"hidden");
});
test("provider context excludes changing CLI roots and preserves tool output, skill reminders and source history",()=>{
  const old="C:\\Temp\\dyui-agent-ABC123",next="C:\\Temp\\dyui-agent-DE456F";
  const environment="<system-reminder>\n# Environment\n - Primary working directory: "+old+"\n</system-reminder>";
  const change="<system-reminder>\n# Environment update\n - Primary working directory: "+next+" (was "+old+")\n</system-reminder>";
  const skill="<system-reminder>Skill instructions</system-reminder>";
  const messages=[{role:"user",content:environment+skill+"question"},
    {role:"user",content:[{type:"text",text:change+"next"},{type:"tool_result",content:environment}]}];
  const projected=projectMessages(messages);
  assert.ok(projected[0].content.endsWith(skill+"question"));
  assert.doesNotMatch(projected[0].content,/dyui-agent-/);
  assert.doesNotMatch(projected[1].content[0].text,/dyui-agent-/);
  assert.equal(projected[1].content[1].content,environment);
  assert.equal(messages[0].content,environment+skill+"question");
});

test("one shared Work repair only reissues an invalid model response and counts both calls",async()=>{
  const seen=[],events=[],signal=new AbortController().signal;
  const provider=workProvider(async data=>{
    seen.push(data);
    data.reportUsage({input:7,output:2});
    if(seen.length!==2)throw Object.assign(Error("private fixture"),{code:"provider_tool_arguments"});
    return Response.json({ok:true});
  },event=>events.push(event));
  const body={system:[{type:"text",text:"Review"}],tools:[{name:"mcp__project__read"}]};
  assert.ok((await provider.send(body,signal,true)).ok);
  assert.deepEqual(provider.usage(),{input:14,output:4});
  assert.equal(body.system.length,1);
  assert.equal(seen[1].system.length,2);
  assert.equal(events[0].specialist,true);
  await assert.rejects(provider.send(body,signal,true),/provider_tool_arguments/);
  assert.equal(seen.length,3);
  assert.equal(events.filter(e=>e.phase==="repair").length,1);
  assert.doesNotMatch(JSON.stringify([events,seen]),/private fixture/);
});

test("Work accepts a bounded plan and delegation batch, never parallel approvals or duplicate IDs",async()=>{
  const response=async(names,projectBatch=true,duplicate=false)=>{
    const calls=names.map((name,i)=>({id:"id"+(duplicate?0:i),type:"function",function:{name,arguments:"{}"}}));
    const send=chatCompletions("https://test.example/v1/chat/completions","test","test",async(url,init)=>{
      assert.equal(JSON.parse(init.body).projectBatch,undefined);
      return Response.json({choices:[{finish_reason:"tool_calls",message:{tool_calls:calls}}]});
    });
    return send({projectBatch,model:"test",messages:[{role:"user",content:"Review"}],
      tools:names.map(name=>({name,input_schema:{type:"object"}}))},new AbortController().signal);
  };
  const plan=["mcp__project__todos","Agent"];
  assert.deepEqual((await (await response(plan)).json()).content.map(c=>c.name),plan);
  for(const result of [()=>response(plan,false),()=>response(plan,true,true),()=>response(["mcp__project__edit","mcp__project__command"]),
    ()=>response(["mcp__project__read","mcp__project__edit"]),()=>response(Array(7).fill("mcp__project__list"))])
    await assert.rejects(result(),e=>e.code==="provider_tool_sequence");
});

test("Work transport failures never replay requests or expose private diagnostics",async()=>{
  let attempts=0;
  const provider=workProvider(async()=>{attempts++;throw Error("private fixture");},()=>{});
  const signal=new AbortController().signal;
  await assert.rejects(provider.send({},signal,true),{message:"connection"});
  assert.equal(attempts,1);
  assert.equal(provider.usage(),undefined);
});

test("Git inspector separates both sides of the index, renames, deletions and private files",async t=>{
  const {root,tools,controller}=sample(t);
  const git=(...args)=>execFileSync("git",["-c","core.hooksPath=NUL","-c","commit.gpgsign=false",...args],{cwd:root,windowsHide:true,stdio:"pipe"});
  git("init","-b","main");
  for(const path of ["one.txt","old name.txt","gone.txt"])writeFileSync(join(root,path),path);
  git("add",".");git("-c","user.name=Fixture","-c","user.email=fixture@example.org","commit","-m","Fixture");
  git("mv","old name.txt","new name.txt");
  writeFileSync(join(root,"one.txt"),"index");git("add","one.txt");
  writeFileSync(join(root,"one.txt"),"local");
  rmSync(join(root,"gone.txt"));
  writeFileSync(join(root,"new [1].txt"),"untracked");
  writeFileSync(join(root,".env"),"restricted");
  const index=readFileSync(join(root,".git","index"));
  const review=path=>gitReview(root,path,tools,controller.signal);
  const state=await review("page:0");
  assert.equal(state.hidden,1);
  assert.deepEqual(state.items.filter(i=>i.path==="one.txt").map(i=>i.side),["Staged","Unstaged"]);
  assert.ok(state.items.some(i=>i.from==="old name.txt" && i.code==="R"));
  assert.match((await review("Staged:new name.txt")).patch,/rename from/);
  assert.match((await review("Staged:one.txt")).patch,/\+index/);
  assert.match((await review("Unstaged:one.txt")).patch,/\+local/);
  assert.match((await review("Unstaged:gone.txt")).patch,/deleted file/);
  assert.match((await review("Untracked:new [1].txt")).patch,/\+untracked/);
  await assert.rejects(review("Untracked:.env"),/changed/);
  assert.deepEqual(readFileSync(join(root,".git","index")),index);
  git("config","filter.external.clean","unused");
  await assert.rejects(review("page:0"),/gitconfig/);
});

test("reviewed Git changes stage, unstage, reject stale data and commit only the approved index",async t=>{
  const {root,tools,controller}=sample(t);
  const git=(...args)=>execFileSync("git",args,{cwd:root,windowsHide:true,encoding:"utf8"});
  git("init","-b","main");
  git("config","user.name","Test");git("config","user.email","fixture@example.org");
  const file=join(root,"tracked.txt");
  writeFileSync(file,"first");
  const change=(path,approve=async()=>true)=>gitReview(root,path,tools,controller.signal,{subject:"Local commit",approve});
  await assert.rejects(change("Untracked:tracked.txt",async()=>false),/declined/);
  await assert.rejects(change("Untracked:tracked.txt",async()=>{writeFileSync(file,"second");return true;}),/changed/);
  assert.equal(git("ls-files"),"");
  await change("Untracked:tracked.txt");
  await change("Staged:tracked.txt");
  assert.equal(git("ls-files"),"");
  await change("Untracked:tracked.txt");
  writeFileSync(file,"third");
  await change("commit",async ({detail})=>{assert.match(detail,/second/);assert.doesNotMatch(detail,/third/);return true;});
  assert.equal(git("show","HEAD:tracked.txt"),"second");
  assert.equal(readFileSync(file,"utf8"),"third");
  await change("Unstaged:tracked.txt");
  await change("Staged:tracked.txt");
  assert.equal(git("show",":tracked.txt"),"second");
  writeFileSync(join(root,".env"),"restricted");
  git("add",".env","tracked.txt");
  await assert.rejects(change("commit"),/restricted/);
});

test("only selected line ranges are checkpointed and undone",async t=>{
  const {root,tools,s}=sample(t,{approve:async()=>["0.1"]});
  const old="first\r\nstays\r\nlast\r\n";
  const file=join(root,"a.txt");
  writeFileSync(file,old);
  await tools.save([{path:"a.txt",old,text:"change\r\nstays\r\nselected\r\n"},{path:"b.txt",old:null,text:"omitted"}]);
  assert.equal(readFileSync(file,"utf8"),"first\r\nstays\r\nselected\r\n");
  assert.throws(()=>readFileSync(join(root,"b.txt")),/ENOENT/);
  s.undo(tools,s.history().undo);
  assert.equal(readFileSync(file,"utf8"),old);
  await assert.rejects(tools.save([{path:"a.txt",old,text:"other"}]),/declined/);
});

test("Git review shows unresolved content conflicts without touching the merge",async t=>{
  const {root,tools,controller}=sample(t);
  const git=(...args)=>execFileSync("git",["-c","core.hooksPath=NUL","-c","commit.gpgsign=false",
    "-c","user.name=Fixture","-c","user.email=fixture@example.org",...args],{cwd:root,windowsHide:true,stdio:"pipe"});
  function save(value){
    writeFileSync(join(root,"file.txt"),value+"\n");
    git("add","file.txt");
    git("commit","-m",value);
  }
  git("init","-b","main");
  save("original");
  git("checkout","-b","incoming");
  save("incoming change");
  git("checkout","main");
  save("local change");
  assert.throws(()=>git("merge","incoming"));
  const index=git("ls-files","-u");
  const review=path=>gitReview(root,path,tools,controller.signal);
  assert.deepEqual((await review("page:0")).items,[{side:"Conflicts",path:"file.txt",code:"UU"}]);
  const {patch}=await review("Conflicts:file.txt");
  assert.match(patch,/<<<<<<< HEAD/);
  assert.match(patch,/incoming change/);
  assert.deepEqual(git("ls-files","-u"),index);
});

test("group edits require one approval, detect stale files and undo as a unit",async t=>{
  const grants=[];
  const {root,s,tools}=sample(t,{approve:async d=>{grants.push(d);return true;}});
  writeFileSync(join(root,"a.txt"),"first");
  const edits=[{path:"a.txt",old:"first",text:"changed"},{path:"b.txt",old:null,text:"second"}];
  assert.equal((await tools.call("edit_files",{edits})).error,false);
  assert.equal(grants.length,1);
  assert.deepEqual(grants[0].files,s.review(s.history().changes[0].key).files);
  writeFileSync(join(root,"b.txt"),"external");
  assert.throws(()=>s.undo(tools,s.history().undo),/changed/);
  assert.equal(readFileSync(join(root,"a.txt"),"utf8"),"changed");
  writeFileSync(join(root,"b.txt"),"second");
  s.undo(tools,s.history().undo);
  assert.equal(readFileSync(join(root,"a.txt"),"utf8"),"first");
  assert.throws(()=>readFileSync(join(root,"b.txt")),/ENOENT/);
  await assert.rejects(tools.save([...edits,edits[0]]),/batch/);
  await assert.rejects(tools.save([{...edits[0],old:"stale"}]),/changed/);
  await tools.save(edits);
  assert.equal(readFileSync(join(root,"b.txt"),"utf8"),"second");
});
test("no partial writes on denied, stale, or failed multi-file groups",async t=>{
  const {root,controller}=sample(t);
  const a=join(root,"a.txt"),b=join(root,"b.txt");
  writeFileSync(a,"a");writeFileSync(b,"b");
  const edits=["a","b"].map(old=>({old,path:old+".txt",text:"new"}));
  const group=(approve,readOnly=false)=>projectTools({root,readOnly,signal:controller.signal,approve,
    checkpoint:()=>()=>{throw Error("disk");}}).save(edits);
  await assert.rejects(group(()=>false),/declined/);
  await assert.rejects(group(()=>true,true),/batch/);
  await assert.rejects(group(()=>true),/changed/);
  assert.equal(readFileSync(b,"utf8"),"b");
  await assert.rejects(group(()=>{writeFileSync(b,"outside");return true;}),/changed/);
  assert.equal(readFileSync(a,"utf8"),"a");
  assert.equal(readFileSync(b,"utf8"),"outside");
});
test("PowerShell keeps session state, reports exit status and receives no provider variables",{skip:process.platform!=="win32",timeout:25000},async t=>{
  const {root}=sample(t);
  mkdirSync(join(root,"sub"));
  const commands=["$value=21; Set-Location sub","$value * 2","Test-Path Env:DYUI_AGENT_MODEL","throw 'bad input'",
    "[Console]::Write('z' * 140000)","Write-Output 'recovered'"];
  let out="";
  const locations=[];
  await terminal(root,async request=>{locations.push(request.detail);return commands.shift();},s=>out+=s,AbortSignal.timeout(20000));
  assert.equal(locations[1],join(root,"sub"));
  assert.match(out,/42[\s\S]*False[\s\S]*bad input[\s\S]*\[exit 1\]/);
  assert.equal(out.includes("CLIXML"),false);
  assert.match(out,/\[Output truncated\][\s\S]*recovered/);
  assert.ok(out.length<130000);
});

test("every edit is approved once and undo refuses intervening file changes",async t=>{
  const approvals=[];
  const {tools,s,root}=sample(t,{approve:async a=>{approvals.push(a);return true;}});
  const path="file.txt";
  await tools.call("write",{path,text:"example"});
  assert.equal((await tools.call("edit",{path,old:"amp",text:"plod"})).text,"Saved file.txt");
  assert.equal(approvals[1].after,"explodle");
  assert.deepEqual(s.lastEdit(),{path,status:"applied"});
  s.undo(tools,path);
  assert.deepEqual(s.lastEdit(),{path,status:"undone"});
  const options=workOptions({lastEdit:s.lastEdit(),specialists:true,session:s.id},()=>{});
  for(const brief of [options.systemPrompt,options.agents.reviewer.prompt]){
    assert.match(brief,/undone/);
    assert.match(brief,/same user-selected folder/);
    assert.doesNotMatch(brief,/explodle/);
  }
  assert.equal(readFileSync(join(root,path),"utf8"),"example");
  writeFileSync(join(root,path),"another edit");
  assert.throws(()=>s.undo(tools,path),/changed/);
});
test("read-only tools and rejected requests never run a command or contact a URL",async t=>{
  let calls=0;
  for(const readOnly of [true,false]){
    const {tools}=sample(t,{readOnly,approve:async()=>false,run:()=>calls++,get:()=>calls++});
    for(const [tool,args] of [["fetch",{url:"https://example.org"}],["command",{command:"Get-Location"}],["write",{path:"new",text:"x"}]]){
      assert.ok((await tools.call(tool,args)).error);
    }
  }
  assert.equal(calls,0);
});
test("a failed checkpoint cannot leave a single-file tool edit on disk",async t=>{
  const {root,tools}=sample(t,{checkpoint:()=>()=>{throw Error("disk");}});
  const path="note.txt",file=join(root,path);
  assert.ok((await tools.call("write",{path,text:"new"})).error);
  assert.throws(()=>readFileSync(file),/ENOENT/);
  writeFileSync(file,"prior");
  assert.ok((await tools.call("edit",{path,old:"prior",text:"next"})).error);
  assert.equal(readFileSync(file,"utf8"),"prior");
});
test("failed SQLite undo confirmation restores the working tree and can be retried",async t=>{
  const {root,folder,tools,s}=sample(t);
  const path="note.txt",file=join(root,path);
  const db=new DatabaseSync(join(folder,"session.sqlite3"));
  try{
    db.exec("CREATE TRIGGER refuse_undo BEFORE UPDATE ON checkpoint WHEN NEW.applied=-1 BEGIN SELECT RAISE(ABORT,'disk');END");
    assert.equal((await tools.call("write",{path,text:"mine"})).error,false);
    await tools.save([{path,old:"mine",text:"next"},{path:"extra.txt",old:null,text:"other"}]);
    assert.throws(()=>s.undo(tools,s.history().undo),/changed/);
    assert.equal(readFileSync(file,"utf8"),"next");
    assert.equal(readFileSync(join(root,"extra.txt"),"utf8"),"other");
    db.exec("DROP TRIGGER refuse_undo");
    s.undo(tools,s.history().undo);
    assert.equal(readFileSync(file,"utf8"),"mine");
    assert.throws(()=>readFileSync(join(root,"extra.txt")),/ENOENT/);
    s.undo(tools,path);
    assert.throws(()=>readFileSync(file),/ENOENT/);
  }finally{db.close();}
});
test("all Work edits require exact UTF-8 round trips before approval",async t=>{
  let grants=0;
  const {root,tools}=sample(t,{approve:async()=>{grants++;return true;}});
  const path="note.txt",file=join(root,path);
  writeFileSync(file,"🧭");
  assert.ok((await tools.call("write",{path,text:"\ud800"})).error);
  const edit={path,old:"\udded",text:"?"};
  assert.ok((await tools.call("edit",edit)).error);
  assert.ok((await tools.call("edit_files",{edits:[edit]})).error);
  assert.equal(grants,0);
  assert.equal(readFileSync(file,"utf8"),"🧭");
});
test("one file approval cannot overwrite changes made while waiting",async t=>{
  const {root,tools}=sample(t,{approve:async()=>{writeFileSync(join(root,"sample"),"mine");return true;}});
  writeFileSync(join(root,"sample"),"before");
  assert.ok((await tools.call("write",{path:"sample",text:"theirs"})).error);
  assert.equal(readFileSync(join(root,"sample"),"utf8"),"mine");
});
test("scoped transcripts and project skill guidance have separate authority",async t=>{
  const {folder,root,s,tools}=sample(t);
  const skill=join(root,".claude","skills","review");
  mkdirSync(skill,{recursive:true});
  writeFileSync(join(skill,"SKILL.md"),"Check one invariant.");
  assert.match((await tools.call("skill",{})).text,/review/);
  assert.equal((await tools.call("skill",{name:"review"})).text,"Check one invariant.");
  s.mirror({op:"append",entries:[{type:"assistant"}]});
  assert.deepEqual(s.mirror({op:"load"}),[{type:"assistant"}]);
  const other=openWorkStore(join(folder,"session.sqlite3"),["different"]);
  assert.throws(()=>other.select(s.id),/scope/);other.close();
});
test("agent hooks deny subagent mutations and previews exclude reasoning and private inputs",async()=>{
  const emitted=[];
  const opts=workOptions({specialists:true,readOnly:false,session:"id"},a=>emitted.push(a));
  const denied=await opts.hooks.PreToolUse[0].hooks[0]({hook_event_name:"PreToolUse",tool_name:"mcp__project__write",agent_id:"child"});
  assert.equal(denied.hookSpecificOutput.permissionDecision,"deny");
  for(const type of ["thinking_delta","input_json_delta","text_delta"])
    projectEvent({type:"stream_event",event:{type:"content_block_delta",delta:{type,text:type}}},e=>emitted.push(e));
  assert.deepEqual(emitted,[{phase:"answer",text:"text_delta"}]);
});

test("only the current main agent can supply a structured Work report",async()=>{
  const reports=[];
  const opts=workOptions({structured:true,specialists:true,readOnly:true,session:"id",call:async()=>null},()=>{},r=>reports.push(r));
  const after=opts.hooks.PostToolUse[0].hooks[0];
  const report={summary:"Complete",findings:[],nextSteps:["Verify"]};
  const event={hook_event_name:"PostToolUse",tool_name:"StructuredOutput",tool_input:report};
  await after({...event,agent_id:"child"});
  await after({...event,tool_name:"mcp__project__read"});
  await after(event);
  assert.deepEqual(reports,[report]);
  assert.deepEqual(workReport.parse(reports[0]),report);
  for(const entry of [undefined,"Done.",{...report,nextSteps:42},{...report,extra:true}])
    assert.equal(workReport.safeParse(entry).success,false);
});

test("an explicitly approved PowerShell tool runs in the selected project",{skip:process.platform!=="win32"},async t=>{
  const approvals=[];
  const {root,tools}=sample(t,{approve:async a=>{approvals.push(a);return true;}});
  writeFileSync(join(root,"value.txt"),"Project test");
  const command="Get-Content -LiteralPath ./value.txt";
  const response=await tools.call("command",{command});
  assert.deepEqual(approvals,[{name:"command",detail:command}]);
  assert.equal(response.error,false);
  assert.match(response.text,/Project test/);
});

test("MCP discovery and invocation require separate approvals at a fixed endpoint",async()=>{
  const host="https://tools.example.org/mcp",seen=[],approvals=[];
  const signal=new AbortController().signal;
  const send=async(url,init)=>{
    assert.equal(url.href,host);
    assert.equal(init.headers.has("authorization"),false);
    assert.equal(init.redirect,"error");
    const {id,method,params}=JSON.parse(init.body);
    seen.push(method);
    if(method==="notifications/initialized")return new Response(null,{status:202});
    const result=method==="initialize"?{protocolVersion:params.protocolVersion,capabilities:{tools:{},resources:{}},serverInfo:{name:"test",version:"1"}}:
      method==="resources/list"?{resources:[{name:"Manual",uri:"manual://guide"}]}:
      method==="resources/read"?{contents:[{uri:"manual://guide",text:"Remote manual"}]}:
      method==="tools/list"?{tools:[{name:"lookup",inputSchema:{type:"object"}}]}:
      {content:[{type:"text",text:params.arguments.value}]};
    return Response.json({id,jsonrpc:"2.0",result});
  };
  const approve=async d=>{approvals.push(d.detail);return true;};
  await assert.rejects(remoteTool(host,{},async()=>false,signal,send));
  await assert.rejects(remoteTool(host+"?key=private",{},approve,signal,send));
  assert.deepEqual(seen,[]);
  assert.match((await remoteTool(host,{},approve,signal,send)).text,/lookup/);
  assert.match((await remoteTool(host,{name:"lookup",arguments:'{"value":"blue"}'},approve,signal,send)).text,/blue/);
  assert.equal(approvals.length,2);
  assert.match(approvals[1],/lookup[\s\S]+blue/);
  assert.equal(seen.filter(m=>m==="tools/call").length,1);
  assert.match((await remoteTool(host,{operation:"resources"},approve,signal,send)).text,/Manual/);
  assert.match((await remoteTool(host,{operation:"read",uri:"manual://guide"},approve,signal,send)).text,/Remote manual/);
  assert.match(approvals[3],/Read resource\nmanual:\/\/guide/);
  await assert.rejects(remoteTool(host,{operation:"read",uri:"manual://wrong"},approve,signal,send),/matching text/);
  await assert.rejects(remoteTool(host,{operation:"read",uri:"manual://guide",name:"erase"},approve,signal,send),/Invalid MCP/);
  await assert.rejects(remoteTool(host,{operation:"resources"},async()=>false,signal,send),/Declined/);
  assert.equal(seen.filter(m=>m==="resources/list").length,1);
  const grant=async()=>({bearer:"synthetic-mcp-token"});
  const authenticated=async(url,init)=>{
    assert.equal(init.headers.get("authorization"),"Bearer synthetic-mcp-token");
    const headers=new Headers(init.headers);
    headers.delete("authorization");
    return send(url,{...init,headers});
  };
  const lookup=value=>remoteTool(host,{name:"lookup",arguments:JSON.stringify({value})},grant,signal,authenticated);
  assert.match((await lookup("violet")).text,/violet/);
  await assert.rejects(lookup("synthetic-mcp-token"),/Reflected credential/);
  await assert.rejects(remoteTool(host,{},async()=>({bearer:"bad\nheader"}),signal,authenticated),/Not approved/);
  assert.match((await remoteTool(host,{},approve,signal,send)).text,/lookup/);
});
