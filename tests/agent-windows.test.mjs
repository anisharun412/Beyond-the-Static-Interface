import assert from "node:assert/strict";
import test from "node:test";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runWindowsTurn } from "../services/scene-controller/windows-turn.mjs";
import {circuit} from "./model-fixtures.mjs";

const profile = process.env.DYUI_TEST_RELEASE === "1" ? "release" : "debug";
// Bridge mode never opens the desktop profile. The runner gets only fixture
// credentials, even when testing the files installed by the release setup.
const base = process.env.DYUI_TEST_INSTALLED === "1"
  ? join(process.env.LOCALAPPDATA, "DyUI")
  : fileURLToPath(new URL("../target/" + profile + "/", import.meta.url));
const executable = join(base, "dyui-desktop.exe");
const resources = join(base, "controller");
const model = "claude-sonnet-4-6";
const handoff = { type: "open", version: 1, revision: 7, turn: "01J00000000000000000000001",
  nodes: [{ id: "note", kind: "prose", excerpt: "Apples ripen in September." }], scope: null, tools: [] };
const options = { executable, resources, model, handoff, utterance: "When do the apples ripen?" };

async function packagedQuestion(t, question, onBeat, endpoint, expectedCode = 0, phases = [], fixtureModel="openai/gpt-oss-120b", reports=[]) {
  const env = { DYUI_AGENT_MODEL: model, DYUI_ANTHROPIC_API_KEY: "fixture-only" };
  if(process.env.DYUI_TEST_TRACE)env.NODE_DEBUG="dyui-turn";
  for (const key of ["SystemRoot", "LOCALAPPDATA", "APPDATA", "USERPROFILE", "TEMP", "TMP"]) {
    if (process.env[key]) env[key] = process.env[key];
  }
  const preload = new URL("./agent-provider-fixture.mjs", import.meta.url).href;
  const gemini=endpoint==="https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
  const flags = gemini ? ["--import",new URL("./gemini-provider-fixture.mjs",import.meta.url).href] :
    endpoint ? [] : ["--import", preload];
  if (endpoint) Object.assign(env, {
    DYUI_PROVIDER_PROTOCOL: "openai", DYUI_PROVIDER_ENDPOINT: endpoint, DYUI_AGENT_MODEL: gemini?"gemini-3.8-flash":fixtureModel,
  });
  const child = spawn(join(resources, "node.exe"), [...flags, join(resources, "provider-runner.mjs"), executable, resources],
    { env, windowsHide: true, timeout: 190_000, stdio: ["pipe", "pipe", process.env.DYUI_TEST_TRACE?"inherit":"ignore"] });
  t.after(() => child.kill());
  const exited = once(child, "close");
  const chunks = [];
  if(onBeat){
    const lines=createInterface({input:child.stdout,crlfDelay:Infinity});
    lines.on("line",line=>{
      const frame=JSON.parse(line);
      if(frame.kind==="progress") phases.push(frame.phase);
      else if(frame.kind==="metrics")reports.push(frame.metrics);
      else if(frame.kind==="beat"){
        if(process.env.DYUI_TEST_TRACE)console.log("Fixture received beat",frame.beat.beatNo);
        child.stdin.write(JSON.stringify({kind:"receipt",receipt:onBeat(frame.beat)})+"\n");
      }else if(frame.kind==="answer"){chunks.push(Buffer.from(JSON.stringify(frame.answer)));}
      else if(frame.kind==="turn_error")chunks.push(Buffer.from(JSON.stringify(frame)));
    });
  }else child.stdout.on("data", chunk => chunks.push(chunk));
  child.stdin.write(JSON.stringify(question) + "\n");
  const [code] = await exited;
  assert.equal(code, expectedCode);
  return JSON.parse(Buffer.concat(chunks));
}

test("packaged provider refuses mismatched fixture admission and credentials before starting a worker",async t=>{
  for(const [offlineFixture,flag,key] of [[true,false,false],[false,true,false],[true,true,true]]){
    const env={SystemRoot:process.env.SystemRoot,DYUI_AGENT_MODEL:model};
    if(flag)env.DYUI_OFFLINE_SCENE_SMOKE="1";
    if(key)env.DYUI_ANTHROPIC_API_KEY="fixture-only";
    const child=spawn(join(resources,"node.exe"),[join(resources,"provider-runner.mjs"),executable,resources],
      {env,windowsHide:true,timeout:15000,stdio:["pipe","pipe","ignore"]});
    t.after(()=>child.kill());
    const exited=once(child,"close"),chunks=[];
    child.stdout.on("data",chunk=>chunks.push(chunk));
    child.stdin.write(JSON.stringify({offlineFixture,handoff,utterance:"Synthetic greeting"})+"\n");
    assert.equal((await exited)[0],1);
    assert.deepEqual(JSON.parse(Buffer.concat(chunks)),{kind:"turn_error",code:"startup"});
  }
});

test("packaged simulation rejects a supplied count, repairs the inputs and commits only the recomputed pair",async t=>{
  const requests=[],beats=[];
  const server=createServer(async(req,res)=>{
    const chunks=[];
    for await(const chunk of req)chunks.push(chunk);
    requests.push(JSON.parse(Buffer.concat(chunks)));
    if(requests.length>2){res.writeHead(400);res.end();return;}
    const input={kind:"stack",operations:["push 2","push 7","pop"],paired:true};
    if(requests.length===1)input.size=3;
    else input.layout="circle('orbit',240,120,92,'#084');bind('size',90,35);bind('result',370,35);for(let j=0;j<state.span;j++)bind('slot'+j,170+140*j,125)";
    const call={id:"call_"+requests.length,type:"function",function:{name:"simulate_system",arguments:JSON.stringify(input)}};
    res.writeHead(200,{"Content-Type":"application/json"});
    res.end(JSON.stringify({choices:[{finish_reason:"tool_calls",message:{role:"assistant",content:null,tool_calls:[call]}}]}));
  });
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(()=>server.close());
  const answer=await packagedQuestion(t,{
    handoff:{...handoff,revision:0,nodes:[]},utterance:"Use a stack. Push 2, push 7, then pop.",sceneTurn:true,createNote:true
  },beat=>{
    beats.push(beat);
    return {revision:2,beatNo:1,nodeId:"stack",refMap:{simulation:"stack",output:"counter"}};
  },"http://127.0.0.1:"+server.address().port+"/v1/chat/completions",0,[],"deepseek-v4");
  assert.equal(requests.length,2);
  assert.equal(requests[0].tools[0].function.name,"simulate_system");
  const feedback=requests[1].messages.at(-1);
  assert.equal(feedback.tool_call_id,"call_1");
  assert.match(JSON.parse(feedback.content).error,/Invalid simulation input/);
  assert.equal(beats.length,1);
  const [stack,meter]=beats[0].ops;
  assert.equal(stack.content.type,"spawn_studio");
  assert.equal(meter.cause,"@simulation");
  assert.equal(stack.content.frames.at(-1).find(m=>m[1]==="size")[4],"Size 1");
    assert.ok(stack.content.frames[0].some(m=>m[1]==="art-orbit"));
    assert.equal(stack.content.layout,undefined);
  assert.equal(meter.content.frames.at(-1).find(m=>m[1]==="number")[4],"1");
  assert.match(answer.text,/Pop returns 7.*Top is 2. Size is 1/);
});

test("packaged model tool repairs a failed invariant before committing custom artwork",async t=>{
  const requests=[],beats=[],reports=[];
  const server=createServer(async(req,res)=>{
    const chunks=[];
    for await(const chunk of req)chunks.push(chunk);
    requests.push(JSON.parse(Buffer.concat(chunks)));
    if(requests.length>2){res.writeHead(400);res.end();return;}
    const input=requests.length===1?{...circuit,checks:["v<1"]}:circuit;
    const call={id:"rc_"+requests.length,type:"function",function:{name:"simulate_model",arguments:JSON.stringify(input)}};
    res.writeHead(200,{"Content-Type":"application/json"});
    res.end(JSON.stringify({usage:{prompt_tokens:100*requests.length,completion_tokens:50},
      choices:[{finish_reason:"tool_calls",message:{role:"assistant",content:null,tool_calls:[call]}}]}));
  });
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(()=>server.close());
  const answer=await packagedQuestion(t,{
    handoff:{...handoff,revision:0,nodes:[]},utterance:"How does a capacitor charge?",sceneTurn:true,createNote:true,reportMetrics:true
  },beat=>{
    beats.push(beat);
    return {revision:2,beatNo:1,nodeId:"circuit",refMap:{simulation:"circuit",output:"history"}};
  },"http://127.0.0.1:"+server.address().port+"/v1/chat/completions",0,[],"deepseek-v4",reports);
  assert.equal(reports.length,1);
  assert.equal(reports[0].inputTokens,300);
  assert.equal(reports[0].outputTokens,100);
  assert.equal(reports[0].rejections.model,1);
  assert.equal(reports[0].retries,0);
  assert.ok(Number.isInteger(reports[0].firstCommitMs));
  assert.doesNotMatch(JSON.stringify(reports),/fixture-only|capacitor|127\.0\.0\.1/i);
  assert.equal(requests.length,2);
  assert.equal(requests[0].tools[0].function.name,"simulate_model");
  assert.match(requests[1].messages.at(-1).content,/tick 1/);
  assert.equal(beats.length,1);
  const [scene,history]=beats[0].ops;
  assert.equal(history.cause,"@simulation");
  assert.equal(scene.content.type,"spawn_studio");
  assert.ok(scene.content.frames[0].some(m=>m[1]==="art-electron"));
  assert.equal(scene.content.frames.at(-1).find(m=>m[1]==="v-v")[4],"Charge voltage 4.75106 V");
  assert.doesNotMatch(JSON.stringify(beats),/drive\(|exp\(|"layout"/);
  assert.match(answer.text,/4.75106 V/);
});

test("Gemini has room for reasoning and completes a signed scene through the packaged runner",async t=>{
  const beats=[];
  const answer=await packagedQuestion(t,{handoff,utterance:"Show a harvest",sceneTurn:true,createNote:true},
    beat=>{beats.push(beat);return {revision:8,beatNo:1,refMap:{}};},
    "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions");
  assert.equal(answer.text,"Harvest shown.");
  assert.equal(beats.length,1);
  assert.equal(beats[0].ops[0].content.type,"spawn_stage");
  assert.doesNotMatch(JSON.stringify(beats),/opaque/);
});

test("Gemini reports a malformed call to the host without forwarding response data",async t=>{
  const frame=await packagedQuestion(t,{handoff,utterance:"Exercise malformed Gemini reply"},undefined,
    "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",1);
  assert.deepEqual(frame,{kind:"turn_error",code:"gemini_tool"});
});

test("Gemini never submits an incomplete scene after an output limit",async t=>{
  const frame=await packagedQuestion(t,{handoff,utterance:"Exercise Gemini length",sceneTurn:true,createNote:true},
    ()=>assert.fail("A truncated scene reached the host"),
    "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",1);
  assert.deepEqual(frame,{kind:"turn_error",code:"gemini_length"});
});

test("Send hi reaches Chat Completions with the DyUI prompt and completes without a beat", async t => {
  const requests = [], phases = [];
  const server = createServer(async (req,res) => {
    const chunks = [];
    for await(const chunk of req) chunks.push(chunk);
    requests.push(JSON.parse(Buffer.concat(chunks)));
    res.writeHead(200, {"Content-Type":"application/json"});
    res.end(JSON.stringify({choices:[{finish_reason:"stop",message:{role:"assistant",content:"Hello!"}}]}));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const answer = await packagedQuestion(t, {
    handoff:{...handoff,revision:0,nodes:[]}, utterance:"hi", sceneTurn:true, createNote:true, reportProgress:true
  }, () => assert.fail("Unexpected beat"), "http://127.0.0.1:" + server.address().port + "/openai/v1/chat/completions", 0, phases);
  assert.equal(requests.length, 1);
  assert.deepEqual(phases, ["request", "response"]);
  const {messages,model} = requests[0];
  assert.equal(model, "openai/gpt-oss-120b");
  const prompt = messages.find(m=>m.role==="system").content;
  assert.match(prompt, /You are DyUI/);
  assert.match(prompt, /even if the user never says draw/);
  assert.match(prompt, /avoid visuals/);
  assert.match(prompt, /spawn_story/);
  assert.match(prompt, /spawn_visual/);
  assert.match(prompt, /spawn_diagram/);
  assert.match(prompt, /spawn_stage/);
  assert.match(prompt, /spawn_subject/);
  assert.doesNotMatch(prompt, /shot:|seconds\?/);
  assert.match(prompt, /mcp__scene__submit_beat/);
  assert.doesNotMatch(prompt, /mcp__scene__read_selection/);
  assert.ok(messages.some(m=>m.role==="user" && m.content.includes('"message":"hi"')));
  assert.equal(answer.text, "Hello!");
  assert.equal(answer.revision, 0);
});

test("the runner returns a safe error category for a refused provider credential", async t => {
  let attempts = 0;
  const server = createServer((req,res) => {
    attempts++;
    req.resume();
    res.writeHead(401);
    res.end("private upstream explanation");
  });
  server.listen(0,"127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const frame = await packagedQuestion(t, {handoff, utterance:options.utterance}, undefined,
    "http://127.0.0.1:" + server.address().port + "/v1/chat/completions", 1);
  assert.deepEqual(frame, {kind:"turn_error",code:"authorization"});
  assert.equal(attempts,1);
});

test("the packaged runner delivers a named model and a verified tool receipt to Chat Completions", async t => {
  const requests = [];
  const name = "mcp__scene__submit_beat";
  const input = { version: 1, beatNo: 1, baseRev: 7,
    ops: [{ type: "create", alias: "fruit", content: { type: "spawn_visual", title: "Harvest",
      layers: [{circle:[50,50,28],fill:"#ce3826",frames:[[0,-12,0,85,0]]},
        {path:"M50 26Q50 9 73 12Q70 29 50 26Z",fill:"#116658",delay:25}] } },
      {type:"create",alias:"process",content:{type:"spawn_diagram",title:"From orchard to shop",code:"flowchart LR\n A[Orchard] --> B[Shop]"}}] };
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks));
    requests.push({ body, url: req.url, auth: req.headers.authorization });
    const call = { id: "call_1", type: "function", function: { name, arguments: JSON.stringify(input) } };
    const first = requests.length === 1;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ finish_reason: first ? "tool_calls" : "stop",
      message: first ? { role: "assistant", content: null, tool_calls: [call] }
        : { role: "assistant", content: "September harvest." } }] }));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const beats = [];
  const answer = await packagedQuestion(t, { handoff, utterance: "Show the harvest", sceneTurn: true, createNote: true },
    beat => { beats.push(beat); return { revision: 9, beatNo: 1, refMap: {} }; },
    "http://127.0.0.1:" + server.address().port + "/v1/chat/completions");
  assert.equal(answer.text, "September harvest.");
  assert.deepEqual(beats, [input]);
  assert.equal(requests.length, 2);
  for (const { url, auth, body } of requests) {
    assert.equal(url, "/v1/chat/completions");
    assert.equal(auth, "Bearer fixture-only");
    assert.equal(body.model, "openai/gpt-oss-120b");
    assert.deepEqual(body.tools.map(t => t.function.name), [name]);
  }
  const result = requests[1].body.messages.at(-1);
  assert.equal(result.role, "tool");
  assert.equal(result.tool_call_id, "call_1");
  assert.equal(JSON.parse(result.content).revision, 9);
});

test("the packaged provider runner answers while its native cancellation pipe stays open", async t => {
  const reply = await packagedQuestion(t, { handoff, utterance: options.utterance });
  assert.deepEqual(reply, { turn: handoff.turn, revision: 7, text: "In September." });
});

test("the packaged SDK receives native receipts between two visual beats",async t=>{
  const beats=[],reports=[];
  const answer=await packagedQuestion(t,{handoff,utterance:"Animate an eclipse",sceneTurn:true,createNote:true,effort:"high",reportMetrics:true},beat=>{
    beats.push(beat);
    return {revision:7+beats.length,beatNo:beats.length,refMap:{}};
  },undefined,0,[],model,reports);
  assert.equal(reports.length,1);
  assert.equal(reports[0].adapter,"messages");
  assert.equal(reports[0].attempts.length,3);
  assert.equal(reports[0].inputTokens,60);
  assert.equal(reports[0].outputTokens,12);
  assert.deepEqual(beats.map(b=>[b.beatNo,b.baseRev,b.ops[0].type]),[[1,7,"create"],[2,8,"update"]]);
  assert.equal(answer.text,"The Moon crosses the Sun.");
});

test("a scoped SDK turn reads the witnessed selection through the broker", async t => {
  const excerpt = "A".repeat(160);
  const scope = { nodeId: "note", revision: 7, contentVersion: "fixture-version", excerpt };
  const evidence = { text: excerpt + "Orchard number seven.", truncated: false };
  const answer = await packagedQuestion(t, { handoff: { ...handoff, scope }, evidence, utterance: "Read the selection" });
  assert.deepEqual(answer, { turn: handoff.turn, revision: 7, text: "Orchard number seven." });
});

test("an explicit creation turn returns a prose proposal through the pinned SDK", async t => {
  const reply = await packagedQuestion(t, { handoff, createNote: true, utterance: "Draft a harvest note" });
  assert.equal(reply.turn, handoff.turn);
  assert.equal(reply.revision, 7);
  assert.deepEqual(JSON.parse(reply.text), { type: "spawn_prose", text: "Local harvest" });
});

test("the packaged SDK can propose a flow without geometry or code", async t => {
  const reply = await packagedQuestion(t, { handoff, createNote: true, utterance: "Show the harvest process" });
  assert.deepEqual(JSON.parse(reply.text), { type: "spawn_flow", steps: ["Pick", "Sort", "Pack"] });
});

test("cancelling during provider I/O closes the Windows turn", async () => {
  const controller = new AbortController();
  let reached = false;
  const pending = runWindowsTurn({ ...options, signal: controller.signal, send: (_, signal) => {
    reached = true;
    return new Promise((_, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      setImmediate(() => controller.abort(new Error("Turn cancelled")));
    });
  } });
  await assert.rejects(pending, /Turn cancelled/);
  assert.equal(reached, true);
});
