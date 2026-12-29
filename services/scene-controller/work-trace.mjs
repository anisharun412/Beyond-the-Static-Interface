import {randomBytes} from "node:crypto";
import {performance} from "node:perf_hooks";

const now=()=>String(BigInt(Math.round((performance.timeOrigin+performance.now())*1000))*1000n);
const id=n=>randomBytes(n).toString("hex");

// OTLP/HTTP JSON. Keep an allowlist of numeric attributes. Prompts, generated
// text, paths, model identifiers, provider URLs and account data never enter it.
export function workTrace(endpoint,request=fetch){
  if(!endpoint)return;
  let target;
  try{
    target=new URL(endpoint);
    const local=target.protocol==="http:" && ["127.0.0.1","[::1]","localhost"].includes(target.hostname);
    if((!local && target.protocol!=="https:") || target.username || target.password || target.search ||
       target.hash || !target.pathname.endsWith("/v1/traces"))throw Error();
  }catch{throw Error("collector");}
  const traceId=id(16),spanId=id(8),startTimeUnixNano=now(),children=[];
  let tools=0,specialists=0,repairs=0,switches=0;
  return {
    activity(phase){
      if(phase==="tool")tools++;
      if(phase==="specialist")specialists++;
      if(phase==="repair")repairs++;
      if(phase==="switched")switches++;
    },
    async provider(run){
      const start=now();
      let ok=false;
      try{const result=await run();ok=result.ok;return result;}
      finally{children.push({traceId,spanId:id(8),parentSpanId:spanId,name:"dyui.model.request",kind:3,
        startTimeUnixNano:start,endTimeUnixNano:now(),status:{code:ok?1:2}});}
    },
    async finish(ok,usage,signal){
      const counts={tools,specialists,repairs,switches,requests:children.length,input_tokens:usage?.input,output_tokens:usage?.output};
      const attributes=Object.entries(counts).filter(([,v])=>Number.isSafeInteger(v)).map(([key,v])=>({
        key:"dyui."+key,value:{intValue:String(v)}}));
      const root={traceId,spanId,name:"dyui.work.run",kind:1,startTimeUnixNano,endTimeUnixNano:now(),attributes,status:{code:ok?1:2}};
      const body={resourceSpans:[{resource:{attributes:[{key:"service.name",value:{stringValue:"dyui-work"}}]},
        scopeSpans:[{scope:{name:"dyui.work"},spans:[root,...children]}]}]};
      try{
        const res=await request(target,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body),
          credentials:"omit",redirect:"error",signal:AbortSignal.any([signal,AbortSignal.timeout(6000)])});
        if(!res.ok){await res.body?.cancel();return false;}
        const bytes=[];
        let size=0;
        if(res.body)for await(const chunk of res.body){
          if((size+=chunk.length)>8192)return false;
          bytes.push(chunk);
        }
        const result=JSON.parse(Buffer.concat(bytes).toString("utf8")||"{}");
        return !Number(result.partialSuccess?.rejectedSpans??0);
      }catch{return false;}
    }
  };
}
