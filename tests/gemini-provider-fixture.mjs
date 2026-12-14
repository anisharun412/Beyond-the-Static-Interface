// Offline transport fixture for the trusted runner. No outbound network.
import assert from "node:assert/strict";
const name="mcp__scene__submit_beat";
const extra_content={google:{thought_signature:"opaque-fixture-signature"}};
let count=0;
let wire;
globalThis.fetch=async (url,request)=>{
  assert.equal(url,"https://generativelanguage.googleapis.com/v1beta/openai/chat/completions");
  assert.equal(request.headers.Authorization,"Bearer fixture-only");
  const body=JSON.parse(request.body);
  assert.equal(body.model,"gemini-3.8-flash");
  const truncated=()=>Response.json({choices:[{finish_reason:"length",message:{content:null,
    tool_calls:[{type:"function",function:{name,arguments:'{"version":1,"ops":"['}}]}}]});
  if(body.max_tokens<=2048 || body.reasoning_effort!=="low")return truncated();
  if(body.messages.at(-1).content.includes("Exercise malformed Gemini reply")){
    assert.equal(body.max_tokens,4096);
    assert.equal(++count,1);
    return Response.json({choices:[{finish_reason:"MALFORMED_FUNCTION_CALL",message:{content:"private details"}}]});
  }
  assert.deepEqual(body.tools.map(t=>t.function.name),[name]);
  if(body.max_tokens<=4096 || body.messages.at(-1).content.includes("Exercise Gemini length"))return truncated();
  assert.equal(body.max_tokens,8192);
  assert.match(body.messages[0].content,/spawn_stage/);
  assert.equal(body.tools[0].function.parameters.properties.ops.type,"string");
  if(++count===1){
    const input={version:1,beatNo:1,baseRev:7,ops:[{type:"create",alias:"harvest",content:{
      type:"spawn_stage",title:"Harvest",actors:[{id:"apple",label:"Apple"}],
      cues:[{caption:"Apples ripen in September.",visible:["apple"]}]}}]};
    wire=JSON.stringify({...input,ops:JSON.stringify(input.ops)});
    return Response.json({choices:[{finish_reason:"stop",message:{role:"assistant",content:null,
      tool_calls:[{id:"google-1",type:"function",function:{name,arguments:wire},extra_content}]}}]});
  }
  assert.equal(count,2);
  assert.equal(body.messages.at(-2).tool_calls[0].function.arguments,wire);
  assert.deepEqual(body.messages.at(-2).tool_calls[0].extra_content,extra_content);
  const result=body.messages.at(-1);
  assert.equal(result.name,name);
  assert.equal(result.tool_call_id,"google-1");
  assert.equal(JSON.parse(result.content).revision,8);
  return Response.json({choices:[{finish_reason:"stop",message:{role:"assistant",content:"Harvest shown."}}]});
};
