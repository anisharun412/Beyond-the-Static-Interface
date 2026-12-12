// Only the trusted provider runner translates validated scene tools and evidence.
import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";

export const geminiEndpoint="https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
const beatName="mcp__scene__submit_beat";

// Only enable Google's reasoning control on known thinking text models.
// The provider URL and model come from the trusted runner, never the worker.
export function usesGeminiThinking(endpoint,model) {
  return endpoint===geminiEndpoint &&
    /^gemini-(?:(?:2\.5|3(?:\.\d+)?)-(?:flash(?:-lite)?|pro)|4(?:\.\d+)?-(?:neon|hydrogen|flash|pro))(?:-preview|-latest|-\d{3})?(?:-\d{2}-\d{2})?$/.test(model);
}

// Send only locally assigned categories to the host. Provider text, signatures
// and JSON parser errors may contain private scene data.
export class GeminiResponseError extends Error {
  constructor(code) {
    super(code);
    this.code=code;
  }
}

function googleReply(choice) {
  const reason=typeof choice?.finish_reason==="string" ? choice.finish_reason.toLowerCase() : "";
  if(["length","max_tokens"].includes(reason))throw new GeminiResponseError("gemini_length");
  if(["content_filter","safety","recitation","blocklist","prohibited_content","spii"].includes(reason))
    throw new GeminiResponseError("gemini_filtered");
  if(["malformed_function_call","unexpected_tool_call","too_many_tool_calls"].includes(reason))
    throw new GeminiResponseError("gemini_tool");
  const reply=choice?.message;
  if(!reply)throw new GeminiResponseError("gemini_empty");
  const calls=reply.tool_calls ?? [];
  if(!Array.isArray(calls))throw new GeminiResponseError("gemini_tool");
  if(calls.length>1)throw new GeminiResponseError("gemini_parallel");
  // Google can end a single function call with STOP. A tool_calls finish
  // without a corresponding call is still an invalid exchange.
  if(reason==="tool_calls" && !calls.length)throw new GeminiResponseError("gemini_tool");
  if(!["stop","tool_calls"].includes(reason))throw new GeminiResponseError("gemini_format");
  return reply;
}

function googleInput(call) {
  try {
    const args=call.function.arguments;
    const input=typeof args==="string" ? JSON.parse(args) : structuredClone(args);
    if(!input || typeof input!=="object" || Array.isArray(input))throw new Error();
    if(call.function.name===beatName){
      if(typeof input.ops==="string")input.ops=JSON.parse(input.ops);
      if(!Array.isArray(input.ops) || !input.ops.length || input.ops.length>12 ||
          !input.ops.every(op=>op && typeof op==="object" && !Array.isArray(op)))throw new Error();
    }
    return input;
  } catch {
    throw new GeminiResponseError("gemini_tool");
  }
}

// The runner creates an adapter per turn. Gemini signatures are opaque and
// belong to one exact tool call. Never put them in the SDK or scene history.
function geminiTurn() {
  const issued=new Map();
  function lookup(id) {
    const call=issued.get(id);
    if(!call)throw new Error("Unknown Gemini call");
    return call;
  }
  return {
    remember(call,input){
      const signature=call.extra_content?.google?.thought_signature;
      if(signature!==undefined && (typeof signature!=="string" || !signature.length || signature.length>131072))
        throw new Error("Invalid Gemini signature");
      const local="toolu_"+randomUUID().replaceAll("-","");
      // Some API versions omit ids or repeat them across steps.
      const id=call.id || local;
      if(typeof id!=="string" || id.length>512)throw new Error("Invalid Gemini call id");
      const args=call.function.arguments;
      issued.set(local,{id,name:call.function.name,input:structuredClone(input),signature,
        wire:typeof args==="string" ? args : JSON.stringify(args)});
      return local;
    },
    replay(block){
      const {id,name,input,signature,wire}=lookup(block.id);
      if(name!==block.name || !isDeepStrictEqual(input,block.input))throw new Error("Gemini call changed");
      return {id,type:"function",function:{name,arguments:wire},
        ...(signature && {extra_content:{google:{thought_signature:signature}}})};
    },
    result(block){
      const {id,name}=lookup(block.tool_use_id);
      return {role:"tool",name,tool_call_id:id,content:text(block.content)};
    }
  };
}

// Match the supported function schema vocabulary at the provider boundary.
// Admission and receipt validation still use the original strict contract.
function googleSchema(schema) {
  const {additionalProperties,const:fixed,properties,items,...rest}=schema;
  return {...rest,...(fixed!==undefined && {minimum:fixed,maximum:fixed}),
    ...(properties && {properties:Object.fromEntries(Object.entries(properties).map(([k,v])=>[k,googleSchema(v)]))}),
    ...(items && {items:googleSchema(items)})};
}
function googleParameters(tool) {
  const parameters=googleSchema(tool.input_schema);
  // Gemini can fail to produce a call for untyped objects in an array.
  // Keep the heterogeneous scene operation grammar inside one JSON string.
  if(tool.name===beatName && parameters.properties?.ops){
    parameters.properties.ops={type:"string",description:
      "JSON-encode the entire array of 1 to 12 scene operations as a single string. The examples show the decoded array. No Markdown. Submit only one beat per response and wait for its receipt."};
  }
  return parameters;
}
function text(value) { return typeof value==="string"?value:(value??[]).filter(b=>b.type==="text").map(b=>b.text).join("\n"); }
export function chatCompletions(endpoint,key,model,request=fetch) {
  const google=endpoint===geminiEndpoint ? geminiTurn() : undefined;
  return async (message,signal)=>{
    const messages=[];
    if(message.system){
      const transport=google && message.tools?.some(tool=>tool.name===beatName)
        ? "\nFor Gemini function calls only, keep version, beatNo and baseRev as integers. Serialize the ops array shown in examples to one JSON string in the ops argument. Call one tool at a time and wait for its result. For large requests, submit a compact, complete first scene, then add detail in subsequent beats. Reuse actor IDs across cues. Keep the final summary brief."
        : "";
      messages.push({role:"system",content:text(message.system)+transport});
    }
    for(const item of message.messages){
      const blocks=Array.isArray(item.content)?item.content:[];
      const calls=blocks.filter(b=>b.type==="tool_use");
      const result=blocks.find(b=>b.type==="tool_result");
      if(result)messages.push(google ? google.result(result) : {role:"tool",tool_call_id:result.tool_use_id,content:text(result.content)});
      else messages.push({role:item.role,content:text(item.content)||null,...(calls.length && {
        tool_calls:calls.map(b=>google ? google.replay(b) : ({id:b.id,type:"function",function:{name:b.name,arguments:JSON.stringify(b.input)}}))
      })});
    }
    const tools=message.tools?.map(t=>({type:"function",function:{name:t.name,description:t.description,parameters:google ? googleParameters(t) : t.input_schema}}));
    const body=google
      ? {model,messages,max_tokens:message.max_tokens,...(usesGeminiThinking(endpoint,model) && {reasoning_effort:"low"}),...(tools?.length && {tools})}
      : {model,messages,max_completion_tokens:message.max_tokens,...(tools?.length && {tools,parallel_tool_calls:false})};
    const response=await request(endpoint,{method:"POST",signal,redirect:"error",headers:{"Content-Type":"application/json",Authorization:"Bearer "+key},
      body:JSON.stringify(body)});
    if(!response.ok)return response;
    let size=0;const chunks=[];
    for await(const chunk of response.body){size+=chunk.length;if(size>1024*1024)throw new Error("Provider response too large");chunks.push(chunk);}
    let choice;
    try {
      choice=JSON.parse(Buffer.concat(chunks).toString("utf8"))?.choices?.[0];
    } catch(error) {
      if(google)throw new GeminiResponseError("gemini_format");
      throw error;
    }
    const reply=google ? googleReply(choice) : choice?.message;
    if(!google && (!reply || !["stop","tool_calls","length"].includes(choice.finish_reason)))throw new Error("Provider returned no chat response");
    const calls = reply.tool_calls ?? [];
    if (!google && (!Array.isArray(calls) || calls.length > 1 ||
        (choice.finish_reason === "tool_calls") !== (calls.length === 1))) {
      throw new Error("Expected a single sequential tool call or a chat answer");
    }
    const content=[];
    const answer=google && Array.isArray(reply.content)
      ? reply.content.filter(b=>b?.type==="text" && typeof b.text==="string").map(b=>b.text).join("\n")
      : reply.content;
    if(typeof answer==="string" && answer.trim())content.push({type:"text",text:answer});
    for(const call of calls){
      if (!tools?.some(t=>t.function.name===call?.function?.name) ||
          (call.type!==undefined && call.type!=="function") ||
          (!google && (typeof call.id !== "string" || !/^[\w-]{1,128}$/.test(call.id) ||
          typeof call.function.arguments !== "string"))) {
        if(google)throw new GeminiResponseError("gemini_tool");
        throw new Error("Invalid provider tool call");
      }
      const input = google ? googleInput(call) : JSON.parse(call.function.arguments);
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid tool arguments");
      content.push({type:"tool_use",id:google ? google.remember(call,input) : call.id,name:call.function.name,input});
    }
    if (!content.length && google)throw new GeminiResponseError("gemini_empty");
    if (!content.length) throw new Error("Empty provider response");
    const stop_reason=reply.tool_calls?.length?"tool_use":choice.finish_reason==="length"?"max_tokens":"end_turn";
    const base={id:"msg_"+randomUUID(),type:"message",role:"assistant",model:message.model,usage:{input_tokens:0,output_tokens:0}};
    if(!message.stream)return Response.json({...base,content,stop_reason,stop_sequence:null});
    const events=[{type:"message_start",message:{...base,content:[],stop_reason:null,stop_sequence:null}}];
    content.forEach((b,index)=>events.push({type:"content_block_start",index,content_block:b.type==="text"?{type:"text",text:""}:{...b,input:{}}},
      {type:"content_block_delta",index,delta:b.type==="text"?{type:"text_delta",text:b.text}:{type:"input_json_delta",partial_json:JSON.stringify(b.input)}},
      {type:"content_block_stop",index}));
    events.push({type:"message_delta",delta:{stop_reason,stop_sequence:null},usage:{output_tokens:0}},{type:"message_stop"});
    return new Response(events.map(e=>"event: "+e.type+"\ndata: "+JSON.stringify(e)+"\n\n").join(""),{headers:{"content-type":"text/event-stream"}});
  };
}
