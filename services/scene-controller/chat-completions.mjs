// Only the trusted provider runner translates validated scene tools and evidence.
import { randomUUID } from "node:crypto";
function text(value) { return typeof value==="string"?value:(value??[]).filter(b=>b.type==="text").map(b=>b.text).join("\n"); }
export function chatCompletions(endpoint,key,model,request=fetch) {
  return async (message,signal)=>{
    const messages=[];
    if(message.system)messages.push({role:"system",content:text(message.system)});
    for(const item of message.messages){
      const blocks=Array.isArray(item.content)?item.content:[];
      const calls=blocks.filter(b=>b.type==="tool_use");
      const result=blocks.find(b=>b.type==="tool_result");
      if(result)messages.push({role:"tool",tool_call_id:result.tool_use_id,content:text(result.content)});
      else messages.push({role:item.role,content:text(item.content)||null,...(calls.length && {
        tool_calls:calls.map(b=>({id:b.id,type:"function",function:{name:b.name,arguments:JSON.stringify(b.input)}}))
      })});
    }
    const tools=message.tools?.map(t=>({type:"function",function:{name:t.name,description:t.description,parameters:t.input_schema}}));
    const response=await request(endpoint,{method:"POST",signal,redirect:"error",headers:{"Content-Type":"application/json",Authorization:"Bearer "+key},
      body:JSON.stringify({model,messages,max_completion_tokens:message.max_tokens,...(tools?.length && {tools,parallel_tool_calls:false})})});
    if(!response.ok)return response;
    let size=0;const chunks=[];
    for await(const chunk of response.body){size+=chunk.length;if(size>1024*1024)throw new Error("Provider response too large");chunks.push(chunk);}
    const choice=JSON.parse(Buffer.concat(chunks).toString("utf8")).choices?.[0];
    const reply=choice?.message;
    if(!reply || !["stop","tool_calls","length"].includes(choice.finish_reason))throw new Error("Provider returned no chat response");
    const calls = reply.tool_calls ?? [];
    if (!Array.isArray(calls) || calls.length > 1 ||
        (choice.finish_reason === "tool_calls") !== (calls.length === 1)) {
      throw new Error("Expected a single sequential tool call or a chat answer");
    }
    const content=[];
    if(typeof reply.content==="string" && reply.content)content.push({type:"text",text:reply.content});
    for(const call of calls){
      if (!tools?.some(t=>t.function.name===call?.function?.name) ||
          typeof call.id !== "string" || !/^[\w-]{1,128}$/.test(call.id) ||
          typeof call.function.arguments !== "string") throw new Error("Invalid provider tool call");
      const input = JSON.parse(call.function.arguments);
      if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid tool arguments");
      content.push({type:"tool_use",id:call.id,name:call.function.name,input});
    }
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
