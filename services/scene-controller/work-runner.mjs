import {createInterface} from "node:readline";
import {randomUUID} from "node:crypto";
import {runWindowsTurn} from "./windows-turn.mjs";
import {anthropicMessages} from "./provider-gateway.mjs";
import {chatCompletions} from "./chat-completions.mjs";
import {openWorkStore} from "./work-store.mjs";
import {projectTools} from "./work-project.mjs";

const input=createInterface({input:process.stdin,crlfDelay:Infinity});
const lines=input[Symbol.asyncIterator]();
const controller=new AbortController(),{signal}=controller;
const emit=frame=>process.stdout.write(JSON.stringify(frame)+"\n");
let pending,db,session,prompt,failed,calls=0;
async function approve(detail){
  signal.throwIfAborted();
  if(pending)return false;
  const id=randomUUID();
  const reply=Promise.withResolvers();
  pending={id,reply};
  emit({type:"approval",id,...detail});
  return reply.promise;
}
try{
  const req=JSON.parse((await lines.next()).value);
  const {root,chat,project,file,action,turn}=req;
  const {DYUI_PROVIDER_ENDPOINT:endpoint,DYUI_PROVIDER_PROTOCOL:protocol,DYUI_AGENT_MODEL:model,DYUI_ANTHROPIC_API_KEY:key}=process.env;
  delete process.env.DYUI_ANTHROPIC_API_KEY;
  db=openWorkStore(file,[chat,project,root,protocol,endpoint,model]);
  void (async()=>{
    for await(const line of {[Symbol.asyncIterator]:()=>lines}){
      const msg=JSON.parse(line);
      if(!pending || msg.id!==pending.id)break;
      pending.reply.resolve(msg.answer);
      pending=undefined;
    }
  })().catch(()=>{}).finally(()=>{controller.abort();pending?.reply.resolve(false);});
  if(action==="history" && !req.id)emit({type:"result",sessions:db.sessions(),turns:[]});
  else{
    prompt=action==="send"?req.prompt:null;
    session=db.select(req.id,prompt);
    const tools=projectTools({root,readOnly:req.readOnly,signal,approve,checkpoint:session.checkpoint});
    if(action==="undo")session.undo(tools,req.path);
    if(prompt){
      if(!key || !model)throw Error("connection");
      const wireModel=protocol?"claude-sonnet-4-6":model;
      const work={config:{session:session.id,resume:session.resume,readOnly:req.readOnly,
        specialists:req.specialists,structured:req.structured,
        ...(!protocol && {effort:req.effort??undefined,budget:req.budget??undefined})},
        async call(name,args){
          if(name==="store")return session.mirror(args);
          return tools.call(name,args);
        }};
      const send=async(body,abort)=>{
        // The sandbox cannot select a destination or supply API credentials.
        if(!Array.isArray(body.messages) || body.mcp_servers || body.container ||
          body.tools?.some(t=>t.type || !/^(?:mcp__project__(?:read|list|search|skill|command|ask|fetch|edit|write)|Agent|TodoWrite|StructuredOutput)$/.test(t.name)))throw Error("tools");
        const payload={model:wireModel,system:body.system,messages:body.messages,tools:body.tools,
          stream:body.stream===true,max_tokens:Math.min(4096,body.max_tokens||4096)};
        if(!protocol && req.effort)payload.output_config={effort:req.effort};
        const upstream=protocol==="openai"?chatCompletions(endpoint,key,model):anthropicMessages(key,endpoint,model);
        emit({type:"status",calls:++calls});
        let response;
        try{response=await upstream(payload,abort);}catch{failed="connection";throw Error(failed);}
        if(!response.ok)failed=response.status===429?"rate":response.status===401 || response.status===403?"auth":"connection";
        return response;
      };
      const answer=await runWindowsTurn({executable:process.argv[2],resources:process.argv[3],model:wireModel,signal,send,work,
        handoff:{version:1,type:"open",revision:0,turn,nodes:[],scope:null,tools:[]},utterance:prompt,
        activity:event=>emit({type:"activity",...event})});
      if(!db.select(session.id).resume)throw Error("mirror");
      session.complete(prompt,answer.text);
    }
    emit({type:"result",...session.history(),calls});
  }
}catch(e){
  const code=failed??(["scope","budget","capacity","tools","connection","format","turns","changed","mirror"].includes(e.message)?e.message:"worker");
  emit({type:"error",code,id:session?.id});
}finally{
  controller.abort();
  db?.close();
  input.close();
  process.stdin.destroy();
}
