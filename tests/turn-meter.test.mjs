import assert from "node:assert/strict";
import test from "node:test";
import {createTurnMeter,TurnBudgetError} from "../services/scene-controller/turn-meter.mjs";
import {matchProposal,parseJob,providerPolicy} from "../services/scene-controller/src/turn-policy.ts";
import {chatCompletions,geminiEndpoint} from "../services/scene-controller/chat-completions.mjs";
import {reviewPreview} from "../services/scene-controller/vision-review.mjs";
import {cache,cooling} from "./model-fixtures.mjs";
import {circuit} from "./model-fixtures.mjs";
import {executeModel,parseModel} from "@ls/simulation";
import {cases,scoreReadings} from "./engineering-cases.mjs";

test("engineering reference traces catch stale states, swapped labels and wrong units",()=>{
  for(const [id,model] of [["rc",circuit],["cache",cache],["thermal",cooling]]){
    const {signals}=cases.find(c=>c.id===id);
    const rows=executeModel(parseModel(model)).frames.map(f=>signals.map(key=>Number(f[key].toPrecision(6))));
    assert.ok(scoreReadings(id,rows));
    assert.ok(!scoreReadings(id,rows.slice(1)));
    assert.ok(!scoreReadings(id,rows.map(([a,b])=>[b,a])));
    assert.ok(!scoreReadings(id,rows.map(([a,b])=>[a,b/1000])));
  }
});

const groq="https://api.groq.com/openai/v1/chat/completions";
const key="private-fixture";
const endpoint="https://example.test/api";
const model="deepseek-v4.1-flash:free";
const settings={model,endpoint,protocol:"openai",sceneTurn:true,signal:new AbortController().signal};
const options={body:JSON.stringify({max_tokens:100,stream:false})};
const message={model:"test",max_tokens:100,system:"Auto",messages:[{role:"user",content:"hello"}]};

test("parallel tool results precede the skill instructions carried alongside them",async()=>{
  let sent;
  const send=chatCompletions(endpoint,key,model,async(_,init)=>{
    sent=JSON.parse(init.body).messages;
    return Response.json({choices:[{finish_reason:"stop",message:{role:"assistant",content:"OK"}}]});
  });
  const names=["Skill","mcp__project__list"];
  await send({...message,messages:[...message.messages,
    {role:"assistant",content:names.map(name=>({type:"tool_use",id:name,name,input:{}}))},
    {role:"user",content:[{type:"tool_result",tool_use_id:"Skill",content:"Launching"},
      {type:"text",text:"Check the species and count."},
      {type:"tool_result",tool_use_id:names[1],content:"design.txt"}]}
  ]});
  assert.deepEqual(sent.slice(-3),[
    {role:"tool",tool_call_id:"Skill",content:"Launching"},
    {role:"tool",tool_call_id:names[1],content:"design.txt"},
    {role:"user",content:"Check the species and count."}]);
});

test("Messages streams visible Unicode text before the provider closes and excludes private blocks",async()=>{
  const seen=[],arrival=Promise.withResolvers();
  let writer;
  const stream=new ReadableStream({start(c){writer=c;}});
  const meter=createTurnMeter({...settings,protocol:"anthropic",preview:text=>{seen.push(text);if(text)arrival.resolve();},
    request:async()=>new Response(stream)});
  const pending=meter.generate(endpoint,{body:JSON.stringify({max_tokens:100,stream:true})});
  const bytes=new TextEncoder().encode([
    {type:"message_start",message:{usage:{input_tokens:1}}},
    {type:"content_block_delta",delta:{type:"thinking_delta",text:"private"}},
    {type:"content_block_delta",delta:{type:"input_json_delta",text:"tool"}},
    {type:"content_block_delta",delta:{type:"text_delta",text:"Hello 👋"}}
  ].map(e=>"data: "+JSON.stringify(e)+"\r\n\r\n").join(""));
  for(const b of bytes)writer.enqueue(new Uint8Array([b]));
  await arrival.promise;
  assert.deepEqual(seen,[null,"Hello 👋"]);
  writer.close();
  await pending;
});
test("large provider text deltas preserve Unicode and order across bounded native preview frames",async()=>{
  const seen=[];
  const meter=createTurnMeter({...settings,protocol:"anthropic",preview:value=>seen.push(value),
    request:async()=>{
      const events=["A".repeat(4095)+"🙂"+"B".repeat(4094)+"😄","more"];
      return new Response(events.map(text=>"data: "+JSON.stringify({type:"content_block_delta",delta:{type:"text_delta",text}})+"\n\n").join(""));
    }});
  await meter.generate(endpoint,{body:JSON.stringify({max_tokens:4096,stream:true})});
  assert.ok(seen.every(s=>s.length<=4096 && s.isWellFormed()));
  assert.equal(seen.join(""),"A".repeat(4095)+"🙂"+"B".repeat(4094));
});
const reply=usage=>Response.json({usage,choices:[{finish_reason:"stop",message:{role:"assistant",content:"OK"}}]});

test("route policy preserves provider restrictions and never grants delegation by model name",()=>{
  for(const [protocol,url,name,adapter,direct] of [
    [undefined,undefined,model,"messages",false],["anthropic",endpoint,model,"messages",false],
    ["openai",groq,model,"groq",false],["openai",geminiEndpoint,model,"gemini",false],
    ["openai",endpoint,"vendor/deepseek-v4","chat",true],["openai",endpoint,"other","chat",false]
  ]){
    const p=providerPolicy(protocol,url,name);
    assert.equal(p.adapter,adapter);
    assert.equal(p.directScenes,direct);
    assert.equal(p.previewEligible,url===groq);
    assert.equal(p.concurrency,1);
    assert.equal(p.nativeDelegation,false);
  }
});

test("only the active specialist can propose typed data for its own exploration and revision",()=>{
  const ids={version:1,turn:"t",session:"s",exploration:"e",revision:2,requestId:"request",role:"visual"};
  const job=parseJob({...ids,objective:"Show a cooling part",verifiedFrames:[{T:90},{T:55}]});
  const reply={...ids,art:cooling.art};
  assert.deepEqual(matchProposal(job,reply),reply);
  for(const patch of [{version:2},{turn:"stale"},{session:"stale"},{exploration:"sibling"},{revision:3},
    {requestId:"stale"},{role:"simulation"},{submitBeat:{}},{command:"exec"},{layout:"bad"}]){
    assert.throws(()=>matchProposal(job,{...reply,...patch}));
  }
  for(const patch of [{key},{endpoint},{messages:[]},{verifiedFrames:[]},{objective:"x".repeat(17000)}])
    assert.throws(()=>parseJob({...job,...patch}));
  const scope={...ids,role:"simulation"};
  const repair=parseJob({...scope,objective:"Cache trace",diagnostic:"Unexpected variable"});
  const {layout,...program}=cache;
  assert.deepEqual(matchProposal(repair,{...scope,program}).program,program);
  assert.throws(()=>matchProposal(repair,{...scope,program:cache}));
});

test("Chat Completions preserves provider counts in both SDK formats without leaking inputs",async()=>{
  for(const stream of [false,true]){
    let time=0;
    const meter=createTurnMeter({...settings,now:()=>time,request:async()=>{
      time+=39;
      return reply({prompt_tokens:58,completion_tokens:8,prompt_tokens_details:{cached_tokens:40},completion_tokens_details:{reasoning_tokens:6}});
    }});
    meter.beginRequest();
    const send=chatCompletions(endpoint,key,model,meter.generate);
    const result=await send({...message,stream});
    if(stream){
      const events=(await result.text()).split("\n").filter(l=>l.startsWith("data:")).map(l=>JSON.parse(l.slice(5)));
      assert.equal(events[0].message.usage.input_tokens,58);
      assert.equal(events.at(-2).usage.output_tokens,8);
    }else assert.deepEqual((await result.json()).usage,{input_tokens:58,output_tokens:8});
    const m=meter.report();
    assert.equal(m.inputTokens,58);
    assert.equal(m.outputTokens,8);
    assert.equal(m.attempts[0].durationMs,39);
    assert.doesNotMatch(JSON.stringify(m),/hello|private-fixture|example.test|deepseek/);
  }
});

test("Messages counts distinct cache fields and final cumulative delta exactly once",async()=>{
  const usage={input_tokens:40,cache_read_input_tokens:15,cache_creation_input_tokens:5,output_tokens:1};
  const body=[{type:"message_start",message:{usage}},{type:"message_delta",usage:{output_tokens:3}},
    {type:"message_delta",usage:{output_tokens:9}},{type:"message_stop"}]
    .map(e=>"data: "+JSON.stringify(e)+"\r\n\r\n").join("");
  for(const [stream,payload,output] of [[true,body,9],[true,body.slice(0,body.lastIndexOf("data:")),null],[false,JSON.stringify({usage}),1]]){
    const m=createTurnMeter({...settings,protocol:"anthropic",request:async()=>new Response(payload)});
    m.beginRequest();
    assert.equal(await (await m.generate(endpoint,{body:JSON.stringify({max_tokens:100,stream})})).text(),payload);
    assert.equal(m.report().inputTokens,output===null?null:60);
    assert.equal(m.report().outputTokens,output);
  }
});

test("a malformed first generation and a compact retry are two physical calls",async()=>{
  let n=0;
  const m=createTurnMeter({...settings,request:async()=>{
    n++;
    return Response.json({usage:{prompt_tokens:n*10,completion_tokens:5},choices:[{finish_reason:"tool_calls",
      message:{tool_calls:[{id:"id"+n,type:"function",function:{name:"simulate_model",
        arguments:n===1?"broken":JSON.stringify(cache)}}]}}]});
  }});
  m.beginRequest();
  const send=chatCompletions(endpoint,key,model,m.generate,0,"Simulate a cache");
  await send({...message,tools:[{name:"mcp__scene__submit_beat"}]});
  const report=m.report();
  assert.equal(report.attempts.length,2);
  assert.equal(report.retries,1);
  assert.equal(report.inputTokens,30);
  assert.equal(report.attempts[1].retryCause,"arguments");
  assert.equal(report.outputTokens,10);
});

test("output-limit recovery is distinct from malformed tool arguments",async()=>{
  let n=0;
  const m=createTurnMeter({...settings,request:async(_,options)=>{
    assert.equal(JSON.parse(options.body).retryCause,undefined);
    n++;
    return Response.json({usage:{prompt_tokens:15,completion_tokens:10},choices:[{
      finish_reason:n===1?"length":"tool_calls",message:{tool_calls:[{id:"id"+n,type:"function",
        function:{name:"simulate_model",arguments:n===1?"{":JSON.stringify(cache)}}]}}]});
  }});
  const send=chatCompletions(endpoint,key,model,m.generate,0,"Simulate a cache");
  await send({...message,tools:[{name:"mcp__scene__submit_beat"}]});
  assert.equal(m.report().attempts[1].retryCause,"length");
});

test("a locally rejected request cannot hide another request's retry",async()=>{
  const meter=createTurnMeter({...settings,request:async()=>reply({prompt_tokens:4,completion_tokens:1})});
  meter.beginRequest();
  await assert.rejects(meter.generate(endpoint,{body:"{}"}),TurnBudgetError);
  meter.beginRequest();
  await meter.generate(endpoint,options);
  await meter.generate(endpoint,options,"secret input");
  assert.equal(meter.report().attempts[1].retryCause,"unknown");
  meter.beginRequest();
  await meter.generate(endpoint,options);
  assert.equal(meter.report().attempts.length,3);
  assert.equal(meter.report().retries,1);
});

test("unreported counts stay unknown and conservatively consume the reserved output budget",async()=>{
  let n=0;
  const m=createTurnMeter({...settings,request:async()=>reply(++n===1?
    {prompt_tokens:20,completion_tokens:5}:{prompt_tokens:"12",completion_tokens:-1}),outputLimit:105});
  for(let i=0;i<2;i++)await m.generate(endpoint,options);
  await assert.rejects(m.generate(endpoint,options),TurnBudgetError);
  assert.equal(n,2);
  assert.equal(m.report().inputTokens,null);
  assert.equal(m.report().outputTokens,null);
  assert.equal(m.report().attempts[0].output,5);
});

test("provider calls share cancellation, concurrency and a turn-wide attempt limit",async()=>{
  const ac=new AbortController();
  const m=createTurnMeter({...settings,signal:ac.signal,request:async(_,init)=>new Promise((resolve,reject)=>{
    init.signal.addEventListener("abort",()=>reject(init.signal.reason),{once:true});
  })});
  const waiting=m.generate(endpoint,options);
  await assert.rejects(m.generate(endpoint,options),TurnBudgetError);
  ac.abort();
  await assert.rejects(waiting,{name:"AbortError"});
  await assert.rejects(m.generate(endpoint,options),{name:"AbortError"});
  assert.equal(m.report().attempts.length,1);
  const plain=createTurnMeter({...settings,sceneTurn:false,request:async()=>new Response(null,{status:429})});
  for(let i=0;i<4;i++)await plain.generate(endpoint,options);
  await assert.rejects(plain.generate(endpoint,options),TurnBudgetError);
  await assert.rejects(plain.review(endpoint,options),TurnBudgetError);
  assert.equal(plain.report().attempts.length,4);
});

test("explicit image review shares the Groq turn budget without recording images or prompts",async()=>{
  const m=createTurnMeter({...settings,endpoint:groq,request:async()=>reply({prompt_tokens:25,completion_tokens:7})});
  await reviewPreview({...settings,endpoint:groq,key,prompt:"private-review",
    preview:{image:"data:image/png;base64,iVBORw0KGgoAAA==",objects:[{op:1,figure:{title:"fixture",design:{parts:[]}}}]},request:m.review});
  assert.equal(m.report().attempts[0].review,true);
  assert.equal(m.report().outputTokens,7);
  assert.doesNotMatch(JSON.stringify(m.report()),/private|base64|fixture/);
});
