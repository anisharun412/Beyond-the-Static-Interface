// Only the trusted provider runner translates validated scene tools and evidence.
import {cinemaParameters} from "@ls/catalog";
import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { animationTool, animationHint, animationBeat, figureTool, figureBeat, cycleTool, cycleHint, cycleBeat, cycleFormat } from "./groq-animation.mjs";

import { geminiEndpoint, usesGeminiThinking, textOnlyRequest } from "@ls/protocol";
export { geminiEndpoint, usesGeminiThinking };
const beatName="mcp__scene__submit_beat";
const groqEndpoint="https://api.groq.com/openai/v1/chat/completions";

// Do not forward failed_generation, provider text, parser exceptions or headers.
// Only the exact Groq route has this error contract. Never execute a rejected call.
export async function groqRejection(response) {
  if(response.status===413) return "groq_size";
  if(response.status!==400 && response.status!==422)return;
  try {
    let size=0;
    const chunks=[];
    for await(const chunk of response.body){
      size+=chunk.byteLength;
      if(size>65536)return "groq_request";
      chunks.push(chunk);
    }
    const error=JSON.parse(Buffer.concat(chunks).toString("utf8"))?.error;
    if(error?.code==="tool_use_failed" || typeof error?.failed_generation==="string")return "groq_tool";
    if(error?.code==="context_length_exceeded")return "groq_size";
  }catch{ /* Preserve the bounded category even for a malformed error document. */ }
  return "groq_request";
}

export class ChatResponseError extends Error {
  constructor(code){super(code);this.code=code;}
}

export class GroqResponseError extends Error {
  constructor(code){super(code);this.code=code;}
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
// A narrowly scoped Auto hint for a fresh, unselected closed transfer.
// Only the current utterance is eligible, never history, quoted data or tool output.
function closedTransfer(prompt){
  if(!prompt || prompt.length>320 || textOnlyRequest(prompt) ||
    /\b(?:no|not|never|without|avoid|skip|only|instead|don't|text|words?|list|code|markdown|essay|paragraph|sentences?|bullets?|table|write|translate|describe in|poem|format)\b/i.test(prompt))return false;
  if(/\b(?:mermaid|compare|comparison|draw|illustrate|cutaway|custom|multiple|vs|artwork|recycle|bicycle)\b/i.test(prompt))return false;
  return /^\s*(?:please )?(?:how (?:do|does)|explain (?:how|the))\b/i.test(prompt) &&
    (/\b(?:move|moves|flow|flows|travel|travels|pass|passes|transfer|transfers|circulate|circulates)\b[^?!.]*\b(?:to|into|through|between)\b[^?!.]*\b(?:back|return|returns|again)\b/i.test(prompt) ||
      /^\s*(?:please )?explain (?:how )?the [\w -]{1,48} cycle\b/i.test(prompt));
}

export function chatCompletions(endpoint,key,model,request=fetch,firstRevision,utterance) {
  const google=endpoint===geminiEndpoint ? geminiTurn() : undefined;
  const animations=new Map();
  const groq=endpoint===groqEndpoint;
  const wireIds=new Map();
  let proposedSummary;
  let triedFormat=false;
  let retriedCinema=false;
  const send=async (message,signal)=>{
    proposedSummary=undefined;
    const messages=[];
    // The gateway builds tool results from actual host receipts. Only failed
    // attempts at beat one may reuse its shorthand and original base revision.
    const history=message.messages.flatMap(m=>Array.isArray(m.content)?m.content:[]);
    const previous=history.filter(b=>b.type==="tool_use" && b.name===beatName);
    const animate=groq && Number.isSafeInteger(firstRevision) && firstRevision>=0 &&
      message.tools?.some(t=>t.name===beatName) && previous.length<3 && previous.every(call=>{
        const result=history.find(b=>b.type==="tool_result" && b.tool_use_id===call.id);
        try{return typeof JSON.parse(text(result?.content))?.error==="string";}
        catch{return false;}
      });
    // A first-turn shorthand for a self-contained scene. Never substitute
    // this for a selection, continuation, update or multi-node request.
    const direct=!google && !groq && /(?:^|\/)deepseek[-/]/i.test(model) && firstRevision===0 &&
      message.tools?.length===1 && message.tools[0].name===beatName &&
      previous.length<3 && previous.every(call=>{
        const result=history.find(b=>b.type==="tool_result" && b.tool_use_id===call.id);
        try{return typeof JSON.parse(text(result?.content))?.error==="string";}
        catch{return false;}
      });
    const requireVisual=animate && firstRevision===0 && message.tools.length===1 &&
      ["openai/gpt-oss-120b","openai/gpt-oss-20b","qwen/qwen3.8-27b"].includes(model) && closedTransfer(utterance);
    const saved=groq && history.some(block=>{
      if(block.type!=="tool_result" || !animations.has(block.tool_use_id))return false;
      try{
        const receipt=JSON.parse(text(block.content));
        return !receipt.error && Number.isSafeInteger(receipt.revision) && receipt.revision>firstRevision;
      }catch{return false;}
    });
    if(requireVisual)messages.push({role:"system",content:cycleHint});
    else if(message.system){
      const transport=google && message.tools?.some(tool=>tool.name===beatName)
        ? "\nFor Gemini function calls only, keep version, beatNo and baseRev as integers. Serialize the ops array shown in examples to one JSON string in the ops argument. Call one tool at a time and wait for its result. For large requests, submit a compact, complete first scene, then add detail in subsequent beats. Reuse actor IDs across cues. Keep the final summary brief."
        : "";
      const status=saved?"\nThe first visual tool succeeded. Its scene is saved. animate_scene and illustrate_parts are first-beat shortcuts, so they disappear after success. Do not recreate the scene, retry a success, or claim the tool was unsupported. Answer the original question in plain language now unless more distinct visuals are needed.":"";
      const direction=direct?"\nFor a single complete animated explanation of a physical event, call direct_scene once, before text. Pass the cinema fields directly without type, ops, IDs for the outer node or a beat envelope. Include each subject named in the question as recognizable artwork. Draw what actually travels in cargo, never replace the moving subject with an unlabeled dot. Use simple filled silhouettes, uppercase paths and 3 short cues. Your captions together must answer the question. This tool finishes the answer on success. Keep other formats and written-only replies on their normal path.":"";
      messages.push({role:"system",content:text(message.system)+transport+(animate?animationHint:"")+status+direction+
        (direct && retriedCinema && !previous.length?"\nGenerate a fresh direct_scene call with valid JSON. Use 2 or 3 actors, 2 short shots and simple path silhouettes. Keep it compact.":"")});
    }
    for(const item of message.messages){
      const blocks=Array.isArray(item.content)?item.content:[];
      const calls=blocks.filter(b=>b.type==="tool_use");
      const result=blocks.find(b=>b.type==="tool_result");
      if(result){
        const batch=animations.get(result.tool_use_id);
        if(batch){
          // One transaction covers every member. They all receive the same
          // genuine receipt, including a rejection if any part failed.
          for(const {id} of batch.calls)messages.push({role:"tool",tool_call_id:id,content:text(result.content)});
        }else messages.push(google ? google.result(result) : {role:"tool",tool_call_id:wireIds.get(result.tool_use_id)??result.tool_use_id,content:text(result.content)});
      }
      else messages.push({role:item.role,content:text(item.content)||null,...(calls.length && {
        tool_calls:calls.flatMap(b=>{
          if(google)return google.replay(b);
          const animation=animations.get(b.id);
          if(animation){
            if(b.name!==beatName || !isDeepStrictEqual(b.input,animation.beat))throw Error("Animation changed");
            return animation.calls;
          }
          return {id:wireIds.get(b.id)??b.id,type:"function",function:{name:b.name,arguments:JSON.stringify(b.input)}};
        })
      })});
    }
    const tools=message.tools?.map(t=>({type:"function",function:{name:t.name,description:t.description,parameters:google ? googleParameters(t) : t.input_schema}}));
    if(direct)tools.unshift({type:"function",function:{name:"direct_scene",
      description:"Complete one original cinematic explanation with illustrated actors, changing scenery, camera and meaningful transformations. Submit all cues at once.",
      parameters:cinemaParameters()}});
    if(requireVisual)tools.splice(0,tools.length,cycleTool);
    else if(animate)tools.unshift(animationTool,figureTool);
    const effort=message.reasoning_effort ?? (usesGeminiThinking(endpoint,model) ? "low" : undefined);
    const body={model,messages,...(effort && {reasoning_effort:effort}),
      ...(requireVisual && {tool_choice:"required"}),
      ...(google ? {max_tokens:message.max_tokens} : {max_completion_tokens:message.max_tokens}),
      ...(tools?.length && {tools,...(!google && {parallel_tool_calls:false})})};
    const post=data=>request(endpoint,{method:"POST",signal,redirect:"error",headers:{"Content-Type":"application/json",Authorization:"Bearer "+key},
      body:JSON.stringify(data)});
    let response=await post(body);
    let structured=false;
    if(!response.ok){
      if(endpoint===groqEndpoint){
        const code=await groqRejection(response);
        if(code){
          if(!response.bodyUsed)await response.body?.cancel();
          if(code!=="groq_tool" || !requireVisual || previous.length || triedFormat ||
            !model.startsWith("openai/gpt-oss-") || signal?.aborted)throw new GroqResponseError(code);
          // A rejected call cannot be executed. Request a fresh plan once,
          // without any provider diagnostics, rejected arguments or tools.
          triedFormat=structured=true;
          const {tools:_,tool_choice:__,parallel_tool_calls:___,...plain}=body;
          const instructions=cycleHint.replace("Call explain_cycle once","Return JSON")+
            " Each step has a short label, transfer, caption and symbol. Use an empty symbol if unknown.";
          response=await post({...plain,response_format:cycleFormat,
            messages:[{role:"system",content:instructions},...messages.slice(1)]});
        }
      }
      if(!response.ok)return response;
    }
    let size=0;const chunks=[];
    for await(const chunk of response.body){size+=chunk.length;if(size>1024*1024)throw new Error("Provider response too large");chunks.push(chunk);}
    let choice;
    try {
      choice=JSON.parse(Buffer.concat(chunks).toString("utf8"))?.choices?.[0];
    } catch(error) {
      if(google)throw new GeminiResponseError("gemini_format");
      if(groq)throw new GroqResponseError("groq_format");
      throw error;
    }
    const reply=google ? googleReply(choice) : choice?.message;
    if(groq && (!reply || !["stop","tool_calls","length"].includes(choice.finish_reason)))
      throw new GroqResponseError("groq_format");
    if(!google && (!reply || !["stop","tool_calls","length"].includes(choice.finish_reason)))throw new Error("Provider returned no chat response");
    if(structured && (choice.finish_reason!=="stop" || typeof reply.content!=="string" || reply.tool_calls?.length))
      throw new GroqResponseError("groq_format");
    // The SDK still sees only the existing admitted semantic beat. Its
    // arguments must pass exactly the same compiler in both transports.
    const calls = structured ? [{id:randomUUID(),type:"function",function:{
      name:cycleTool.function.name,arguments:reply.content}}] : reply.tool_calls ?? [];
    if(endpoint===groqEndpoint && choice.finish_reason==="length")
      throw new GroqResponseError("groq_length");
    if(!google && !groq && choice.finish_reason==="length" && (calls.length || !reply.content))
      throw new ChatResponseError("provider_length");
    const figures=animate && Array.isArray(calls) && calls.length>=1 && calls.length<=6 &&
      calls.every(c=>c?.function?.name===figureTool.function.name);
    if (!google && (!Array.isArray(calls) || (calls.length > 1 && !figures) ||
        (structured || choice.finish_reason === "tool_calls") !== (calls.length > 0))) {
      if(endpoint===groqEndpoint)throw new GroqResponseError("groq_sequence");
      throw new ChatResponseError("provider_tool_sequence");
    }
    const content=[];
    const answer=google && Array.isArray(reply.content)
      ? reply.content.filter(b=>b?.type==="text" && typeof b.text==="string").map(b=>b.text).join("\n")
      : reply.content;
    if(!structured && typeof answer==="string" && answer.trim())content.push({type:"text",text:answer});
    const drawings=[];
    const ids=new Set();
    for(const call of calls){
      if (!tools?.some(t=>t.function.name===call?.function?.name) ||
          (call.type!==undefined && call.type!=="function") ||
          (!google && (typeof call.id !== "string" || !(groq || direct?/^[!-~]{1,256}$/:/^[\w-]{1,128}$/).test(call.id) ||
          typeof call.function.arguments !== "string"))) {
        if(google)throw new GeminiResponseError("gemini_tool");
        if(groq)throw new GroqResponseError("groq_call");
        throw new ChatResponseError("provider_tool");
      }
      let input;
      try { input = google ? googleInput(call) : JSON.parse(call.function.arguments); }
      catch(error){
        // Discard malformed JSON entirely. There is no tool receipt to replay
        // and no model text, key or raw parse error in the correction.
        if(direct && call.function.name==="direct_scene" && !previous.length && !retriedCinema && !signal?.aborted){
          retriedCinema=true;
          return send(message,signal);
        }
        if(endpoint===groqEndpoint)throw new GroqResponseError("groq_arguments");
        if(!google)throw new ChatResponseError("provider_tool_arguments");
        throw error;
      }
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid tool arguments");
      if(direct && call.function.name==="direct_scene"){
        const beat={version:1,beatNo:1,baseRev:0,ops:[{type:"create",alias:"film",content:{...input,type:"spawn_cinema"}}]};
        const id="toolu_"+randomUUID().replaceAll("-","");
        animations.set(id,{calls:[{id:call.id,type:"function",function:{name:"direct_scene",arguments:call.function.arguments}}],beat});
        proposedSummary=structuredClone(beat);
        content.push({type:"tool_use",id,name:beatName,input:beat});
        continue;
      }
      if(requireVisual || figures || (animate && call.function.name===animationTool.function.name)){
        if(ids.has(call.id) || animations.has(call.id))throw new GroqResponseError("groq_sequence");
        ids.add(call.id);
        let beat;
        try{
          if(figures){
            figureBeat(input,firstRevision);
            const offset=drawings.length;
            for(const item of input.drawings)drawings.push(item.afterDrawing===undefined?item:
              {...item,afterDrawing:item.afterDrawing+offset});
            if(ids.size<calls.length)continue;
          }
          beat=requireVisual ? cycleBeat(input,firstRevision) :
            figures ? figureBeat({drawings},firstRevision) : animationBeat(input,firstRevision);
          if(requireVisual)proposedSummary=structuredClone(beat);
        }catch{throw new GroqResponseError("groq_arguments");}
        const id="toolu_"+randomUUID().replaceAll("-","");
        animations.set(id,{calls:calls.map(c=>({id:c.id,type:"function",
          function:{name:c.function.name,arguments:c.function.arguments}})),beat});
        content.push({type:"tool_use",id,name:beatName,input:beat});
        continue;
      }
      const id=google ? google.remember(call,input) : groq || direct ? "toolu_"+randomUUID().replaceAll("-","") : call.id;
      if(groq || direct)wireIds.set(id,call.id);
      content.push({type:"tool_use",id,name:call.function.name,input});
    }
    if (!content.length && google)throw new GeminiResponseError("gemini_empty");
    if (!content.length && groq)throw new GroqResponseError("groq_empty");
    if (!content.length) throw new ChatResponseError("provider_empty");
    const stop_reason=calls.length?"tool_use":choice.finish_reason==="length"?"max_tokens":"end_turn";
    const base={id:"msg_"+randomUUID(),type:"message",role:"assistant",model:message.model,usage:{input_tokens:0,output_tokens:0}};
    if(!message.stream)return Response.json({...base,content,stop_reason,stop_sequence:null});
    const events=[{type:"message_start",message:{...base,content:[],stop_reason:null,stop_sequence:null}}];
    content.forEach((b,index)=>events.push({type:"content_block_start",index,content_block:b.type==="text"?{type:"text",text:""}:{...b,input:{}}},
      {type:"content_block_delta",index,delta:b.type==="text"?{type:"text_delta",text:b.text}:{type:"input_json_delta",partial_json:JSON.stringify(b.input)}},
      {type:"content_block_stop",index}));
    events.push({type:"message_delta",delta:{stop_reason,stop_sequence:null},usage:{output_tokens:0}},{type:"message_stop"});
    return new Response(events.map(e=>"event: "+e.type+"\ndata: "+JSON.stringify(e)+"\n\n").join(""),{headers:{"content-type":"text/event-stream"}});
  };
  // A verified receipt for this exact model proposal is the only point at
  // which its captions can finish the turn without another generation call.
  send.completeBeat=(beat,receipt)=>{
    const proposal=proposedSummary;
    proposedSummary=undefined;
    if(!proposal || !isDeepStrictEqual(proposal,beat) || receipt?.error!==undefined ||
      receipt?.beatNo!==1 || receipt.revision!==firstRevision+1 || !receipt.nodeId)return;
    return proposal.ops[0].content.cues.map(cue=>cue.caption).join(" ");
  };
  return send;
}
