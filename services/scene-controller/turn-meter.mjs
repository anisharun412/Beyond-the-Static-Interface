import {providerPolicy} from "./src/turn-policy.ts";

const tokens=n=>Number.isSafeInteger(n) && n>=0 && n<=1_000_000_000 ? n:null;
export function chatUsage(usage){
  return {input:tokens(usage?.prompt_tokens),output:tokens(usage?.completion_tokens)};
}

function messageUsage(body,stream){
  let usage;
  if(!stream)usage=JSON.parse(body).usage;
  else{
    // Anthropic message_delta usage is cumulative. Never sum deltas or
    // treat the initial output count as final on a truncated stream.
    let complete=false,finalOutput;
    for(const block of body.split(/\r?\n\r?\n/)){
      const data=block.split(/\r?\n/).filter(line=>line.startsWith("data:")).map(line=>line.slice(5)).join("\n");
      if(!data.trim())continue;
      const event=JSON.parse(data);
      if(event.type==="message_start")usage=event.message?.usage;
      if(event.type==="message_delta" && event.usage){
        usage={...usage,...event.usage};
        finalOutput=event.usage.output_tokens;
      }
      if(event.type==="message_stop")complete=true;
    }
    if(!complete || finalOutput===undefined)return {input:null,output:null};
  }
  // Messages reports cached input separately. Chat Completions includes it
  // in prompt_tokens. Neither protocol needs additional reasoning tokens.
  const parts=[usage?.input_tokens,usage?.cache_read_input_tokens??0,usage?.cache_creation_input_tokens??0].map(tokens);
  return {input:parts.includes(null)?null:parts.reduce((a,b)=>a+b,0),output:tokens(usage?.output_tokens)};
}

export class TurnBudgetError extends Error {}

// An early text-only preview is independent of accounting and the final
// SDK result. Do not expose tool arguments, thinking or error payloads.
function streamPreview(emit){
  const decoder=new TextDecoder();
  let partial="",left=8192;
  return chunk=>{
    if(left<=0)return;
    const blocks=(partial+decoder.decode(chunk,{stream:true})).split(/\r?\n\r?\n/);
    partial=blocks.pop();
    if(partial.length>65536){left=0;return;}
    for(const block of blocks){
      const data=block.split(/\r?\n/).filter(l=>l.startsWith("data:")).map(l=>l.slice(5)).join("\n");
      let e;
      try{e=JSON.parse(data);}catch{continue;}
      if(e?.type==="message_start")emit(null);
      if(e?.type==="content_block_delta" && e.delta?.type==="text_delta" && typeof e.delta.text==="string" && left>0){
        // Keep complete Unicode scalars on the native JSON boundary. A
        // single large delta can span more than one preview frame.
        const text=e.delta.text.toWellFormed();
        for(let i=0;i<text.length && left>0;){
          let end=Math.min(text.length,i+left,i+4096);
          if(end<text.length && /[\uD800-\uDBFF]/.test(text[end-1]))end--;
          if(end===i){left=0;break;}
          emit(text.slice(i,end));
          left-=end-i;
          i=end;
        }
      }
    }
  };
}

// This wraps the actual HTTP boundary. Adapter recovery, rate-limit retries
// and separately authorized image reviews can each make another request.
export function createTurnMeter({protocol,endpoint,model,sceneTurn,signal,request=fetch,preview,
  now=()=>performance.now(),outputLimit=sceneTurn?98304:32768}){
  const policy=providerPolicy(protocol,endpoint,model);
  const start=now();
  const elapsed=()=>Math.max(0,Math.round(now()-start));
  let busy=false,available=outputLimit,submitted=false,retries=0,firstCommitMs=null;
  const attempts=[];
  const rejections={model:0,drawing:0,host:0};
  const modelIssues=[];
  const drawingIssues=[];
  const artwork=[];
  function wrap(review=false,specialist){
    return async(url,init,cause)=>{
      signal.throwIfAborted();
      init.signal?.throwIfAborted();
      const count=attempts.filter(a=>a.review===review).length;
      if(busy || (review && (!sceneTurn || !policy.previewEligible)) ||
        count>=(review?3:sceneTurn?12:4))throw new TurnBudgetError();
      const body=JSON.parse(init.body);
      const reserve=body.max_completion_tokens??body.max_tokens;
      if(!Number.isSafeInteger(reserve) || reserve<1 || reserve>available)throw new TurnBudgetError();
      busy=true;
      const repeat=submitted && !review && !specialist;
      if(!review && !specialist){
        if(submitted)retries++;
        submitted=true;
      }
      available-=reserve;
      const attempt={review,startMs:elapsed(),durationMs:0,status:0,input:null,output:null};
      if(repeat)attempt.retryCause=["length","arguments","format"].includes(cause)?cause:"unknown";
      if(specialist)Object.assign(attempt,{specialist,outcome:"fallback",reason:"transport"});
      attempts.push(attempt);
      try{
        const response=await request(url,{...init,signal:AbortSignal.any([signal,...(init.signal?[init.signal]:[])])});
        attempt.status=response.status;
        if(!response.ok || !response.body)return response;
        // The bridge already requires a complete bounded response before
        // forwarding to the CLI. Keep the original bytes, including SSE.
        const chunks=[];
        const project=preview && policy.adapter==="messages" && body.stream && !review && !specialist
          ? streamPreview(preview) : undefined;
        let bytes=0;
        for await(const chunk of response.body){
          bytes+=chunk.byteLength;
          if(bytes>(review?16384:1024*1024))throw Error("Provider response too large");
          chunks.push(chunk);
          project?.(chunk);
        }
        const raw=Buffer.concat(chunks);
        try{
          const text=raw.toString("utf8");
          const usage=policy.adapter==="messages"?messageUsage(text,body.stream):chatUsage(JSON.parse(text).usage);
          Object.assign(attempt,usage);
          if(usage.output!==null)available+=reserve-usage.output;
        }catch{
          // Missing accounting never masks the adapter's own format error.
          // Keep the reservation when actual output is unknown.
        }
        return new Response(raw,{status:response.status,headers:response.headers});
      }finally{
        attempt.durationMs=elapsed()-attempt.startMs;
        busy=false;
      }
    };
  }
  return {
    policy,generate:wrap(),review:wrap(true),
    // Keep a generation attempt and an output allowance available for the
    // director. A specialist is a separate logical request, never a retry.
    canDelegate(reserve,role){
      return sceneTurn && policy.directScenes && !busy && !signal.aborted && elapsed()<110000 &&
        attempts.length<11 && available>=reserve+8192 &&
        (role==="research"?attempts.length===0 && available>=reserve+10240:
          !attempts.some(a=>a.specialist && a.specialist!=="research"));
    },
    specialist(role,url,init){
      const reserve=JSON.parse(init.body).max_completion_tokens;
      if(!["research","visual","simulation","staging"].includes(role) ||
        reserve>(role==="research"?768:2048) || !this.canDelegate(reserve,role))
        throw new TurnBudgetError();
      return wrap(false,role)(url,init);
    },
    artEvent(code){
      if(artwork.length<12 && ["material","missing","director","specialist","budget","salvaged","plots","composed",
        "unframed","illustrated","parts","format","validation","geometry","bounds","layout","signal","binding",
        "static","motion","sparse","covered","subject","sequence","arguments","truncated","transport","tool","response"].includes(code))
        artwork.push(code);
    },
    decodeIssue(code){
      const attempt=attempts.find(a=>a.specialist==="visual");
      if(attempt && ["box","paint","identity","primitive","schema","fields"].includes(code))
        attempt.primaryIssue=code;
    },
    accepted(role,simplified=false,fitted=false,recoveredFrom){
      const attempt=attempts.find(a=>a.specialist===role);
      if(attempt?.status===200){
        attempt.outcome="accepted";
        if(simplified)attempt.simplified=true;
        if(fitted)attempt.fitted=true;
        if(recoveredFrom)attempt.recoveredFrom=recoveredFrom;
        delete attempt.reason;
      }
    },
    fallback(role,reason){
      const attempt=attempts.find(a=>a.specialist===role);
      if(attempt)attempt.reason=reason;
    },
    beginRequest(){submitted=false;},
    rejected(kind,issue){
      rejections[kind]++;
      if(kind==="drawing" && drawingIssues.length<3 &&
        ["schema","contour","rect","rectschema","rectempty","rectbounds","circle","outline","path","identity","contact","trajectory","motion","composition","size","validation",
          "causality","payload","placement","preflight","illustration","beatfields","actorfields","head","housing","engraving","mount","palette","direction"].includes(issue))
        drawingIssues.push(issue);
      if(kind==="model" && modelIssues.length<3 && ["description","identity","quantity","caption","check","fields","expression","layout","validation"].includes(issue))
        modelIssues.push(issue);
    },
    committed(){firstCommitMs??=elapsed();},
    report(){
      const sum=key=>attempts.length && attempts.every(a=>a[key]!==null)
        ?attempts.reduce((n,a)=>n+a[key],0):null;
      return {
        version:1,adapter:policy.adapter,elapsedMs:elapsed(),firstCommitMs,
        inputTokens:sum("input"),outputTokens:sum("output"),
        retries,
        ...(artwork.length && {artwork:[...artwork]}),
        ...(modelIssues.length && {modelIssues:[...modelIssues]}),
        ...(drawingIssues.length && {drawingIssues:[...drawingIssues]}),
        rejections:{...rejections},attempts:attempts.map(a=>({...a}))
      };
    }
  };
}
