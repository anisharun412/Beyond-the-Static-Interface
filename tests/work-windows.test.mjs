import {test} from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {createServer} from "node:http";
import {createInterface} from "node:readline";
import {once} from "node:events";
import {join,resolve} from "node:path";
import {mkdtempSync,writeFileSync,rmSync,readFileSync,mkdirSync} from "node:fs";
import {tmpdir} from "node:os";

test("isolated SDK Work reads a project, checks approval, streams, resumes and forks", {timeout:550000},async t=>{
  const root=mkdtempSync(join(tmpdir(),"dyui-work-test-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const file=join(root,"state.sqlite3");
  writeFileSync(join(root,"design.txt"),"Pine tree");
  const skillDir=join(root,".claude","skills","review");
  mkdirSync(skillDir,{recursive:true});
  writeFileSync(join(skillDir,"SKILL.md"),"Check the species and count.");
  const plugin=join(root,".claude","plugins","trees");
  for(const part of [".claude-plugin","agents","commands"])mkdirSync(join(plugin,part),{recursive:true});
  writeFileSync(join(plugin,".claude-plugin","plugin.json"),'{"name":"trees"}');
  writeFileSync(join(plugin,"agents","botanist.md"),"Check the species.");
  writeFileSync(join(plugin,"commands","review.md"),"Check the tree height.");
  const calls=[];
  let redirect;
  const server=createServer(async(req,res)=>{
    const bytes=[];
    for await(const b of req)bytes.push(b);
    const body=JSON.parse(Buffer.concat(bytes));
    calls.push(body);
    if(calls.length===4){
      redirect();
      await new Promise(resolve=>setTimeout(resolve,400));
    }
    const tool=(id,name,args)=>({id,type:"function",function:{name:name==="Skill"?name:"mcp__project__"+name,arguments:JSON.stringify(args)}});
    const message=calls.length===1?{tool_calls:[tool("read1","read",{path:"design.txt"})]}:
      calls.length===2?{tool_calls:[tool("edit1","edit",{path:"design.txt",old:"Pine",text:"Pear"})]}:
      calls.length===6?{tool_calls:[tool("skill1","Skill",{skill:"dyui:review"})]}:
      calls.length===7?{tool_calls:[tool("skill2","Skill",{skill:"trees:review"})]}:
      {content:calls.length===3?"Pear tree.":calls.length===4?"Initial response.":calls.length===5?"Resumed.":"Forked."};
    res.writeHead(200,{"content-type":"application/json"});
    res.end(JSON.stringify({model:body.model,usage:{prompt_tokens:100,completion_tokens:15},choices:[{finish_reason:message.content?"stop":"tool_calls",message:{role:"assistant",...message}}]}));
  });
  server.listen(0,"127.0.0.1");await once(server,"listening");
  t.after(()=>server.close());
  const events=[];
  const base=resolve("target",process.env.DYUI_TEST_RELEASE==="1"?"release":"debug");
  const dir=join(base,"controller");
  async function run(id,fork=false){
    const start=events.length;
    const env={DYUI_PROVIDER_PROTOCOL:"openai",DYUI_PROVIDER_ENDPOINT:"http://127.0.0.1:"+server.address().port+"/v1/chat/completions",
      DYUI_AGENT_MODEL:"test-model",DYUI_ANTHROPIC_API_KEY:"fixture-only"};
    for(const k of ["SystemRoot","LOCALAPPDATA","APPDATA","USERPROFILE","TEMP","TMP"])env[k]=process.env[k];
    if(process.env.DYUI_TEST_TRACE)env.NODE_DEBUG="dyui-turn";
    const p=spawn(join(dir,"node.exe"),[join(dir,"work-runner.mjs"),join(base,"dyui-desktop.exe"),dir],
      {env,stdio:["pipe","pipe","inherit"],timeout:170000,windowsHide:true});
    t.after(()=>p.kill());
    const input=frame=>p.stdin.write(JSON.stringify(frame)+"\n");
    redirect=()=>{
      input({id:"model:01J00000000000000000000001",answer:"next-model"});
      input({id:"steer:01J00000000000000000000001",answer:"Use the resumed response."});
    };
    input({action:"send",id,fork,root,chat:"test",project:"p",file,readOnly:false,specialists:true,structured:false,
      skill:fork?"review":null,plugin:fork?"trees":null,
      turn:"01J00000000000000000000001",prompt:id?"Continue.":"Read and update design.txt."});
    const exited=once(p,"close");
    for await(const line of createInterface({input:p.stdout})){
      const e=JSON.parse(line);
      events.push(e);
      if(e.type==="approval"){
        assert.equal(e.name,"edit");
        assert.equal(e.before,"Pine tree");
        assert.equal(e.after,"Pear tree");
        assert.equal(readFileSync(join(root,"design.txt"),"utf8"),e.before);
        input({id:e.id,answer:"yes"});
      }
    }
    const [code,signal]=await exited;
    const frames=events.slice(start);
    const result=frames.at(-1);
    const diagnostic=JSON.stringify({code,signal,frames,calls:calls.length});
    assert.equal(code,0,diagnostic);
    assert.equal(result?.type,"result",diagnostic);
    return result;
  }
  const first=await run(null);
  assert.ok(calls[0].tools.some(t=>t.function.name==="Agent"));
  assert.equal(readFileSync(join(root,"design.txt"),"utf8"),"Pear tree");
  assert.equal(first.undo,"design.txt");
  assert.ok(events.some(e=>e.phase==="answer" && e.text.includes("Pear")));
  assert.ok(events.some(e=>e.phase==="tool" && e.text==="read"));
  assert.equal(first.turns[0].answer,"Pear tree.");
  assert.deepEqual(first.usage,{input:300,output:45});
  const next=await run(first.id);
  assert.equal(next.turns[1].answer,"Resumed.");
  assert.equal(next.updates,1);
  assert.equal(calls[3].model,"test-model");
  assert.equal(calls[4].model,"next-model");
  assert.equal(next.model,"next-model");
  assert.ok(events.some(e=>e.phase==="confirmed" && e.text==="ID 2 · next-model"));
  assert.match(next.turns[1].prompt,/Use the resumed response/);
  assert.match(JSON.stringify(calls[4].messages),/Use the resumed response/);
  assert.match(JSON.stringify(calls.at(-1).messages),/Pear tree/);
  const fork=await run(first.id,true);
  assert.notEqual(fork.id,first.id);
  assert.equal(fork.sessions.length,2);
  assert.equal(fork.turns.at(-1).answer,"Forked.");
  assert.equal(fork.undo,null);
  assert.match(JSON.stringify(calls.at(-1).messages),/same user-selected folder/);
  assert.doesNotMatch(JSON.stringify(calls.at(-1).messages),/dyui-agent-/);
  assert.match(JSON.stringify(calls.at(-1).messages),/Resumed/);
  assert.ok(calls.at(-1).tools.some(t=>t.function.name==="Skill"));
  assert.ok(events.some(e=>e.phase==="tool" && e.text==="Skill"));
  assert.match(JSON.stringify(calls.at(-1).messages),/Check the species and count/);
  assert.match(JSON.stringify(calls.at(-1).messages),/Check the tree height/);
});
