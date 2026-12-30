import {test} from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {createServer} from "node:http";
import {createInterface} from "node:readline";
import {once} from "node:events";
import {join,resolve} from "node:path";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";

test("the Work CLI invokes a reviewer, reports todos and returns a schema-checked result",{timeout:240000},async t=>{
  const root=mkdtempSync(join(tmpdir(),"dyui-agent-roles-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const calls=[],events=[];
  const report={summary:"Reviewed",findings:["One item"],nextSteps:["Recheck"]};
  const server=createServer(async(req,res)=>{
    const chunks=[];
    for await(const chunk of req)chunks.push(chunk);
    const body=JSON.parse(Buffer.concat(chunks));
    const names=body.tools?.map(t=>t.function.name)??[];
    calls.push(names);
    const last=body.messages.at(-1);
    if(process.env.DYUI_TEST_TRACE)console.log("Tools",names,"Last",last.role,last.role==="tool"?last.content?.slice(0,160):"");
    const tool=(name,args)=>({tool_calls:[{id:"call_"+calls.length,type:"function",function:{name,arguments:JSON.stringify(args)}}]});
    const message=calls.length===1?{tool_calls:[
      ...tool("mcp__project__todos",{todos:[{content:"Review project",status:"in_progress"}]}).tool_calls,
      {...tool("Agent",{description:"Review project",prompt:"Review the design briefly.",subagent_type:"reviewer"}).tool_calls[0],id:"delegate_1"}
    ]}:
      !names.includes("Agent")?{content:"One item"}:
      !body.messages.some(m=>m.tool_calls?.some(c=>c.function.name==="StructuredOutput"))?tool("StructuredOutput",report):
      {content:"Done."};
    res.writeHead(200,{"content-type":"application/json"});
    res.end(JSON.stringify({choices:[{finish_reason:message.content?"stop":"tool_calls",message:{role:"assistant",...message}}]}));
  });
  server.listen(0,"127.0.0.1");await once(server,"listening");
  t.after(()=>server.close());
  const base=resolve("target",process.env.DYUI_TEST_RELEASE==="1"?"release":"debug"),dir=join(base,"controller");
  const env={DYUI_PROVIDER_PROTOCOL:"openai",DYUI_PROVIDER_ENDPOINT:"http://127.0.0.1:"+server.address().port+"/v1/chat/completions",
    DYUI_AGENT_MODEL:"test-model",DYUI_ANTHROPIC_API_KEY:"fixture-only"};
  for(const k of ["SystemRoot","LOCALAPPDATA","APPDATA","USERPROFILE","TEMP","TMP"])env[k]=process.env[k];
  const p=spawn(join(dir,"node.exe"),[join(dir,"work-runner.mjs"),join(base,"dyui-desktop.exe"),dir],
    {env,stdio:["pipe","pipe","inherit"],timeout:220000,windowsHide:true});
  t.after(()=>p.kill());
  p.stdin.write(JSON.stringify({action:"send",root,chat:"test",project:"p",file:join(root,"data.sqlite3"),readOnly:true,specialists:true,structured:true,
    turn:"01J00000000000000000000001",prompt:"Ask the reviewer and return a structured finding."})+"\n");
  const exited=once(p,"close");
  for await(const line of createInterface({input:p.stdout}))events.push(JSON.parse(line));
  const [code,signal]=await exited;
  assert.equal(code,0,JSON.stringify({code,signal,events}));
  assert.equal(events.at(-1)?.type,"result",JSON.stringify(events));
  assert.deepEqual(JSON.parse(events.at(-1).turns[0].answer),report);
  assert.ok(events.some(e=>e.phase==="todos"));
  assert.ok(events.some(e=>e.phase==="specialist" && e.text==="Started"));
  assert.ok(events.some(e=>e.phase==="specialist" && e.text==="Finished"));
  const result=events.at(-1);
  assert.match(result.plan,/in_progress · Review project/);
  assert.deepEqual(result.agents.map(a=>[a.role,a.text]),[["reviewer","Started"],["reviewer","Finished"]]);
  assert.equal(result.agents[0].agent,result.agents[1].agent);
  assert.ok(calls.some(names=>names.includes("mcp__project__read")&&!names.includes("Agent")));
  assert.ok(calls.every(names=>!names.includes("mcp__project__edit")));
});
