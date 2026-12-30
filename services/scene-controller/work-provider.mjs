// One repair per turn shared by the parent and specialists. An invalid
// proposal is discarded before the CLI can execute it. Never replay a tool.
const repairable=new Set(["provider_tool_sequence","provider_empty","provider_tool","provider_tool_arguments"]);
const reason=error=>repairable.has(error?.code) || error?.code==="provider_length"?error.code:"connection";

// The SDK emits environment attachments as user text, including a fresh CLI
// working directory for each process. A change there says nothing about the
// folder selected in DyUI. Project tool results and persisted records stay exact.
export function projectMessages(messages){
  const normalize=text=>text.replace(/<system-reminder>\s*# Environment\b[\s\S]*?<\/system-reminder>/gi,
    reminder=>/Primary working directory: [^\r\n]*[\\/]dyui-agent-[a-z0-9_-]+/i.test(reminder)
      ?"<system-reminder>Work project unchanged. Use the selected project root (.) and project-relative paths. Command and file tools operate in that folder.</system-reminder>"
      :reminder);
  return messages.map(message=>{
    if(message.role!=="user")return message;
    if(typeof message.content==="string")return {...message,content:normalize(message.content)};
    return {...message,content:message.content.map(block=>block.type==="text" && typeof block.text==="string"
      ?{...block,text:normalize(block.text)}:block)};
  });
}
// Capture the model per attempt. A slower specialist response cannot confirm
// or undo a newer switch. Only a successful reply acknowledges the change.
export function workModels(initial,adapter,activity){
  let selected=initial,accepted=initial,queued,pending;
  // Stable, run-local IDs let the user distinguish aliases without relaying
  // arbitrary provider metadata to the renderer or telemetry.
  const identities=new Map();
  return {
    queue(model){queued=model;activity("modelQueued",model);},
    current:()=>accepted,
    queued:()=>!!queued,
    async send(request,signal){
      if(queued){
        selected=queued;queued=undefined;pending={model:selected};
        activity("switching",selected);
      }
      const attempt=pending,model=selected;
      let reported;
      const response=await adapter(model,{...request,reportModel:value=>{reported=value;}},signal);
      if(response.ok){
        if(attempt && pending===attempt){
          accepted=model;
          pending=undefined;
          activity("switched",model);
        }
        if(typeof reported==="string" && reported.trim() && reported.length<=512){
          if(!identities.has(reported))identities.set(reported,identities.size+1);
          const identity="ID "+identities.get(reported)+" · "+model;
          activity(reported===model?"confirmed":"alias",identity);
        }
      }
      return response;
    }
  };
}
export function workProvider(upstream,notify){
  let repaired=false,attempts=0;
  const counts=[];
  async function send(payload,signal,compatible){
    const specialist=payload.tools?.length>0 && payload.tools.every(t=>/^mcp__project__(read|search|list|skill)$/.test(t.name));
    let request=payload;
    if(compatible)request={...payload,projectBatch:true,reportUsage:count=>counts.push(count)};
    for(;;){
      signal.throwIfAborted();
      if(attempts>=24)throw Error("requests");
      notify({type:"status",calls:++attempts,specialist});
      try{
        return await upstream(request,signal);
      }catch(error){
        const code=reason(error);
        if(!compatible || repaired || signal.aborted || attempts>=24 || !repairable.has(code))throw Error(code);
        repaired=true;
        notify({type:"activity",phase:"repair",text:code});
        const hint="Your previous response was unusable and no requested tool ran. Reply with content or one function call from the advertised tool list. Use the exact name and a JSON object for its arguments.";
        request={...request,system:typeof request.system==="string"?request.system+"\n"+hint:
          [...(request.system??[]),{type:"text",text:hint}]};
      }
    }
  }
  function usage(){
    if(!attempts || counts.length!==attempts || counts.some(c=>c.input===null || c.output===null))return;
    return {input:counts.reduce((n,c)=>n+c.input,0),output:counts.reduce((n,c)=>n+c.output,0)};
  }
  return {send,usage};
}
