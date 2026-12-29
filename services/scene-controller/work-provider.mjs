// One repair per turn shared by the parent and specialists. An invalid
// proposal is discarded before the CLI can execute it. Never replay a tool.
const repairable=new Set(["provider_tool_sequence","provider_empty","provider_tool","provider_tool_arguments"]);
const reason=error=>repairable.has(error?.code) || error?.code==="provider_length"?error.code:"connection";
export function workProvider(upstream,notify){
  let repaired=false,attempts=0;
  const counts=[];
  async function send(payload,signal,compatible){
    const specialist=payload.tools?.length>0 && payload.tools.every(t=>/^mcp__project__(read|search|list|skill)$/.test(t.name));
    let request=payload;
    if(compatible)request={...payload,reportUsage:count=>counts.push(count)};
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
