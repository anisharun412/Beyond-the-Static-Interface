import {createInterface} from "node:readline";
import {randomUUID} from "node:crypto";
import {runWindowsTurn} from "./windows-turn.mjs";
import {anthropicMessages} from "./provider-gateway.mjs";
import {chatCompletions} from "./chat-completions.mjs";
import {openWorkStore} from "./work-store.mjs";
import {projectTools} from "./work-project.mjs";
import {workProvider,projectMessages,workModels} from "./work-provider.mjs";
import {remoteTool} from "./remote-tools.mjs";
import {oauthConnection} from "./work-oauth.mjs";
import {workTrace} from "./work-trace.mjs";
import {gitReview} from "./work-git.mjs";
import {terminal} from "./work-terminal.mjs";
import {lookupReference} from "./work-reference.mjs";

const input=createInterface({input:process.stdin,crlfDelay:Infinity});
const lines=input[Symbol.asyncIterator]();
const controller=new AbortController(),{signal}=controller;
const emit=frame=>process.stdout.write(JSON.stringify(frame)+"\n");
let pending,db,session,prompt,failed,usage,calls=0;
let direction,trace;
const updates=[];
async function approve(detail){
  signal.throwIfAborted();
  if(pending)return false;
  const id=randomUUID();
  const reply=Promise.withResolvers();
  pending={id,reply,name:detail.name};
  emit({type:"approval",id,...detail});
  return reply.promise;
}
try{
  const req=JSON.parse((await lines.next()).value);
  if(process.argv[2]==="--reference"){
    emit({references:await lookupReference(req.query)});
  }else{
  const {root,chat,project,file,action,turn}=req;
  const {DYUI_PROVIDER_ENDPOINT:endpoint,DYUI_PROVIDER_PROTOCOL:protocol,DYUI_AGENT_MODEL:model,DYUI_ANTHROPIC_API_KEY:key}=process.env;
  delete process.env.DYUI_ANTHROPIC_API_KEY;
  const validModel=value=>typeof value==="string" && value!==key && !value.startsWith("sk-") && /^[A-Za-z0-9][A-Za-z0-9.:_/@+-]{0,159}$/.test(value);
  let selected=model,models,switched=false;
  if(action==="send" && req.model && req.model!==model){
    if(!validModel(req.model) || req.budget)throw Error("model");
    selected=req.model;switched=true;
  }
  db=openWorkStore(file,[chat,project,root,protocol,endpoint,model]);
  void (async()=>{
    for await(const line of {[Symbol.asyncIterator]:()=>lines}){
      const msg=JSON.parse(line);
      if(action==="send" && msg.id==="model:"+turn){
        if(!models || req.budget || !validModel(msg.answer))emit({type:"activity",phase:"modelRejected",text:""});
        else models.queue(msg.answer);
        continue;
      }
      if(action==="send" && msg.id==="steer:"+turn && typeof msg.answer==="string" &&
        msg.answer.trim() && msg.answer.length<=800){
        if(direction || updates.length>=4)emit({type:"activity",phase:"directionRejected",text:""});
        else direction=msg.answer.trim();
        continue;
      }
      if(!pending || msg.id!==pending.id)break;
      const bearer=pending.name==="mcp" && typeof msg.answer==="string" && msg.answer.startsWith("bearer:");
      pending.reply.resolve(["write","edit","edit_files"].includes(pending.name) && /^files:\d\.\d+(?:,\d\.\d+)*$/.test(msg.answer)?msg.answer.slice(6).split(","):pending.name==="ask" || pending.name==="terminal"?msg.answer:bearer?{bearer:msg.answer.slice(7)}:msg.answer==="yes");
      pending=undefined;
    }
  })().catch(()=>{}).finally(()=>{controller.abort();pending?.reply.resolve(false);});
  const oauth=(action==="send" || action==="connect") && req.mcp && req.oauth!=null && !req.readOnly?
    oauthConnection(req.mcp,req.oauth,approve,signal):undefined;
  if(action==="terminal"){
    if(req.readOnly)throw Error("terminal");
    projectTools({root,readOnly:true,signal});
    await terminal(root,approve,text=>emit({type:"activity",phase:"console",text}),signal);
    emit({type:"result"});
  }
  else if(action==="gitChange"){
    if(req.readOnly || !req.path)throw Error("git");
    try{
      const project=projectTools({root,readOnly:true,signal});
      const {notice}=await gitReview(root,req.path,project,signal,{approve,subject:req.prompt});
      emit({type:"result",notice});
    }catch(e){throw Error(["changed","gitconfig","repository","gitpolicy","identity","restricted","declined","gitlarge","subject"].includes(e.message)?e.message:"git");}
  }
  else if(action==="git"){
    try{
      const project=projectTools({root,readOnly:true,signal});
      emit({type:"result",git:await gitReview(root,req.path,project,signal)});
    }catch(e){throw Error(["changed","gitconfig","repository"].includes(e.message)?e.message:"git");}
  }
  else if(action==="save"){
    if(req.readOnly || !req.edits?.length)throw Error("batch");
    if(req.id)session=db.select(req.id,"Manual edit");
    const tools=projectTools({root,readOnly:false,signal,approve,checkpoint:data=>{
      session??=db.select(null,"Edit "+data.path);
      return session.checkpoint(data);
    }});
    let saved;
    try{saved=await tools.save(req.edits);}
    catch(e){throw Error(["declined","changed","rollback"].includes(e.message)?e.message:"batch");}
    emit({type:"result",saved,...session.history(req.search)});
  }
  else if(action==="inspect"){
    try{
      const project=projectTools({root,readOnly:true,signal});
      emit({type:"result",file:project.inspect(req.path)});
    }catch{throw Error("inspect");}
  }
  else if(action==="review")emit({type:"result",change:db.select(req.id).review(req.path)});
  else if(action==="connect"){
    if(req.readOnly || !req.mcp)throw Error("mcp");
    try{
      const result=await remoteTool(req.mcp,{},approve,signal,fetch,oauth);
      emit({type:"result",tools:result.names});
    }catch(e){throw Error(e.message==="Declined"?"declined":"mcp");}
  }
  else if(action==="history" && !req.id)emit({type:"result",sessions:db.sessions(req.search),turns:[]});
  else{
    prompt=action==="send"?req.prompt:null;
    const parent=req.fork && prompt?db.select(req.id):undefined;
    if(parent && !parent.resume)throw Error("scope");
    session=db.select(parent?null:req.id,prompt);
    if(action==="task")session.task(req.task);
    if(action==="organize")session.organize(req.labels);
    const tools=(prompt || action==="undo") && projectTools({root,readOnly:req.readOnly,signal,approve,checkpoint:session.checkpoint,mcp:req.mcp,oauth});
    if(action==="undo")session.undo(tools,req.path);
    if(prompt){
      if(!key || !model)throw Error("connection");
      if(req.collector && !req.readOnly){
        const candidate=workTrace(req.collector);
        if(await approve({name:"trace",detail:"Send one OpenTelemetry trace to "+req.collector+"? Includes timing, request and token counts. No file contents, names, keys or prompts."}))trace=candidate;
      }
      const wireModel=protocol?"claude-sonnet-4-6":model;
      let skill;
      if(req.skill){
        const result=await tools.call("skill",{name:req.skill});
        if(result.error || !/^[a-z][a-z0-9-]{0,48}$/.test(req.skill))throw Error("skill");
        skill={name:req.skill,text:result.text};
      }
      const work={config:{session:session.id,parent:parent?.id,resume:!!parent || session.resume,readOnly:req.readOnly,
        bundle:req.plugin?tools.plugin(req.plugin):undefined,
        lastEdit:(parent??session).lastEdit(),
        specialists:req.specialists,structured:req.structured,mcp:!!req.mcp,skill,
        ...(!protocol && {effort:req.effort??undefined,budget:req.budget??undefined})},
        async call(name,args){
          if(name==="direction"){
            if(!direction)return null;
            const value=direction;
            direction=undefined;
            updates.push(value);
            emit({type:"activity",phase:"directionApplied",text:""});
            return value;
          }
          if(name==="store")return (args.op==="append"?session:parent??session).mirror(args);
          return tools.call(name,args);
        }};
      // Preserve the SDK's admission identity. Change only the model sent to the
      // already approved upstream endpoint at the next provider boundary.
      const adapters=new Map();
      models=workModels(selected,(selected,request,abort)=>{
        if(!adapters.has(selected))adapters.set(selected,protocol==="openai"?chatCompletions(endpoint,key,selected):anthropicMessages(key,endpoint,selected));
        const adapter=adapters.get(selected);
        return trace?trace.provider(()=>adapter(request,abort)):adapter(request,abort);
      },(phase,text)=>{
        if(phase==="switched"){switched=true;trace?.activity(phase);}
        emit({type:"activity",phase,text});
      });
      const provider=workProvider(models.send,event=>{
        if(event.type==="status"){calls=event.calls;emit({...event,run:turn});}
        else {trace?.activity(event.phase);emit(event);}
      });
      const send=async(body,abort)=>{
        // The sandbox cannot select a destination or supply API credentials.
        if(!Array.isArray(body.messages) || body.mcp_servers || body.container ||
          body.tools?.some(t=>t.type || !/^(?:mcp__project__(?:read|list|search|skill|command|ask|fetch|edit|edit_files|write|mcp|todos)|Skill|Agent|StructuredOutput)$/.test(t.name)))throw Error("tools");
        const payload={model:wireModel,system:body.system,messages:projectMessages(body.messages),tools:body.tools,
          stream:body.stream===true,max_tokens:Math.min(4096,body.max_tokens||4096)};
        if(!protocol && req.effort)payload.output_config={effort:req.effort};
        let response;
        try{response=await provider.send(payload,abort,protocol==="openai");}
        catch(error){failed=abort.aborted?"connection":error.message;throw Error(failed);}
        if(!response.ok)failed=response.status===429?"rate":response.status===401 || response.status===403?"auth":
          response.status>=500?"provider_busy":response.status===400 || response.status===422?"provider_request":"connection";
        return response;
      };
      const answer=await runWindowsTurn({executable:process.argv[2],resources:process.argv[3],model:wireModel,signal,send,work,
        handoff:{version:1,type:"open",revision:0,turn,nodes:[],scope:null,tools:[]},utterance:prompt,
        activity:event=>{
          if(event.phase==="todos")session.plan(event.text);
          if(event.agent){
            event={...event,at:Date.now(),turn};
            session.specialist(event);
          }
          if(event.phase!=="specialist" || event.text==="Started")trace?.activity(event.phase);
          emit({type:"activity",...event});
        }});
      if(!protocol && !switched)usage=answer.usage;
      else if(protocol==="openai")usage=provider.usage();
      if(!db.select(session.id).resume)throw Error("mirror");
      session.complete([prompt,...updates].join("\n\nFollow-up · "),answer.text,parent?.id);
    }
    const exported=trace?await trace.finish(true,usage,signal):undefined;
    emit({type:"result",...session.history(req.search),calls,usage,updates:updates.length,exported,model:models?.current()??selected,missedSwitch:models?.queued()??false});
  }
  }
}catch(e){
  if(trace)await trace.finish(false,usage,signal);
  const code=failed??(["scope","budget","capacity","tools","connection","format","turns","changed","mirror","skill","metadata","archived","plugin","collector","model","declined","mcp","task","inspect","batch","rollback","terminal","git","gitpolicy","identity","restricted","gitlarge","subject","gitconfig","repository"].includes(e.message)?e.message:"worker");
  emit({type:"error",code,id:session?.id});
}finally{
  controller.abort();
  db?.close();
  input.close();
  process.stdin.destroy();
}
