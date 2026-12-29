import {test} from "node:test";
import assert from "node:assert/strict";
import {join} from "node:path";
import {mkdirSync,writeFileSync,readFileSync,mkdtempSync,rmSync,linkSync,symlinkSync} from "node:fs";
import {tmpdir} from "node:os";
import {openWorkStore} from "../services/scene-controller/work-store.mjs";
import {projectTools} from "../services/scene-controller/work-project.mjs";
import {workProvider,projectMessages} from "../services/scene-controller/work-provider.mjs";
import {remoteTool} from "../services/scene-controller/remote-tools.mjs";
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

test("Work transport failures never replay requests or expose private diagnostics",async()=>{
  let attempts=0;
  const provider=workProvider(async()=>{attempts++;throw Error("private fixture");},()=>{});
  const signal=new AbortController().signal;
  await assert.rejects(provider.send({},signal,true),{message:"connection"});
  assert.equal(attempts,1);
  assert.equal(provider.usage(),undefined);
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
    const result=method==="initialize"?{protocolVersion:params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:"test",version:"1"}}:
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
