import {editRelationship,relationships} from "./src/relationships.ts";
import {independentBrief} from "./src/visual-brief.ts";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { debuglog } from "node:util";
import {cinemaIssue,parseComposition} from "@ls/catalog";
import {drawingIssue,reviewArtwork} from "./src/drawing-review.ts";
import {simulate} from "./src/simulation/index.ts";
import {simulateModel} from "./src/simulation/model.ts";
import {spatialFilm,switching,mechanismFeedback,mechanismIssue} from "./src/simulation/spatial-film.ts";
import {planVisual,reviewPlan} from "./src/capability-plan.ts";
import {comparisonSummary,routeAlternatives,wiringAlternatives} from "./src/alternatives.ts";
import {compileRoutes} from "./src/route-plan.ts";
import {compileExplanation} from "./src/explanation-director.ts";
import {cacheScene} from "./src/simulation/cache.ts";
import {InvalidSimulation,program as simulationProgram} from "@ls/simulation";
import {textOnlyRequest} from "@ls/protocol";
import { boundedMessages } from "./provider-gateway.mjs";
const trace = debuglog("dyui-turn");

const sampleHints=new Map([
  ["quantity","Use a numeric start, a short label and an expression per quantity."],
  ["identity","Give each quantity a distinct ASCII key. Never declare dt, tick or pi."],
  ["caption","Give exactly one short step per sample including the initial state."],
  ["description","Keep the title within 52 characters and assumption within 160."],
  ["check","Include at least one invariant as a comparison string."],
  ["fields","Omit extra properties and leave the supplied sample interval unchanged."]
]);
function failureCategory(message){
  if(/^Check simulation model (title|assumption)/.test(message))return "description";
  if(/^Check simulation model (steps)|caption/i.test(message))return "caption";
  if(/^(Check simulation model checks|Model check )/.test(message))return "check";
  if(/^Check simulation model/.test(message))return "fields";
  if(/^(Unknown model variable|Missing model variable|Initialize |Give each signal|Derived variables)/.test(message))return "identity";
  if(/^(Signal |At least one signal|Use fixed signal)/.test(message))return "quantity";
  if(/expression|operator|arity|model result|Unexpected token/.test(message))return "expression";
  if(/text|label|overlap|layout|bounds|drawing|readout/i.test(message))return "layout";
  return "validation";
}

// Only recover a self-contained first drawing after a real host commit.
// Never use guest code, unconfirmed proposals or a partial multi-beat answer.
export function committedDrawingAnswer(handoff,beat,receipt){
  if(handoff.revision!==0 || handoff.scope || handoff.continuation ||
      beat?.baseRev!==0 || beat.beatNo!==1 || !Array.isArray(beat.ops) ||
      ![1,2].includes(beat.ops.length) || receipt?.error!==undefined ||
      receipt?.beatNo!==1 || receipt.revision!==beat.ops.length)return;
  const ids=new Set(),views=[];
  for(const op of beat.ops){
    const id=receipt.refMap?.[op.alias],steps=op.content?.steps;
    if(op.type!=="create" || op.content?.type!=="spawn_studio" ||
       !Object.hasOwn(receipt.refMap??{},op.alias) || typeof id!=="string" || !id || ids.has(id) ||
       !Array.isArray(steps) || steps.length<2 || steps.length>8 ||
       steps.some(s=>typeof s!=="string" || !s.trim() || s.length>240) ||
       (views.length && views[0].length!==steps.length))return;
    ids.add(id);
    views.push(steps);
  }
  if(!ids.has(receipt.nodeId))return;
  const captions=views[0].map((_,i)=>views.map(steps=>steps[i]).join(" ")).join("\n\n");
  return {turn:handoff.turn,revision:handoff.revision,
    text:captions+"\n\nThe provider follow-up failed. These are the saved scene captions."};
}

function drawingFeedback(error,frames){
  const field=/at frames\.(\d+)\.(\d+)\.(\d+)\./.exec(error);
  if(!field)return error;
  const mark=frames?.[field[1]]?.[field[2]];
  if(!Array.isArray(mark))return error;
  const [kind,id]=mark;
  if(typeof id!=="string" || !/^[a-zA-Z][\w-]{0,30}$/.test(id))return error+" Use a short letter-led id.";
  const where="Step "+(Number(field[1])+1)+", mark "+id+". ";
  if(kind==="path" && field[3]==="2"){
    const length=typeof mark[2]==="string"?mark[2].length:0;
    return where+"Path length "+length+". Use a nonempty SVG path of at most 720 characters. Reduce samples or split the curve across distinct ids.";
  }
  if(field[3]==="2" || field[3]==="3")
    return where+"Use finite numeric coordinates. Keep x within 0–480 and y within 0–240.";
  return where+error;
}

// Scope retries to this admitted turn. A claimed ordinal change must not
// refresh the allowance. Only a successful host receipt starts a new beat.
export function limitBeatRepairs(submit,prompt="",onSimulation=()=>{},meter,delegate,handoff) {
  let failures=0;
  const stop="Visual repair limit reached. Explain the limitation in text and finish without further tool calls.";
  return async (beat,drawings)=>{
    if(failures>=3) return {error:stop};
    // Keep the original tool call for receipt matching. Only checked, inert
    // snapshots can enter the native journal, including on an update.
    let error;
    let rendered=0;
    let simulation;
    let lesson;
    let modelSummary;
    let rejectionCategory;
    let standardLayout=false;
    const first=beat?.ops?.[0];
    const scoped=handoff?.scope;
    const selected=scoped && handoff.nodes?.find(n=>n.id===scoped.nodeId);
    let editSummary,editedContent;
    if(beat.ops?.some(op=>op?.content?.type==="edit_relationship")){
      if(!selected || scoped.revision!==handoff.revision || beat.version!==1 ||
          beat.beatNo!==1 || beat.baseRev!==handoff.revision || beat.ops.length!==1 ||
          first.type!=="update" || first.id!==scoped.nodeId || textOnlyRequest(prompt))
        error="Use one revision-bound edit on the selected scene.";
      else try{
        const result=editRelationship(selected,scoped,first.content.change,prompt);
        editedContent=result.content;
        editSummary=result.summary;
      }catch(issue){
        error=issue.name==="ZodError"?"Invalid relationship edit. Check the action and its fields.":issue.message;
      }
    }
    const eligible=delegate && beat?.version===1 && beat.baseRev===0 && beat.beatNo===1 &&
      Array.isArray(beat.ops) && beat.ops.length===1 && first?.type==="create" && !textOnlyRequest(prompt);
    const sampleIssue=first?.content?.type==="simulate_model"?first.content.program?.sampleIssue:undefined;
    const hint=sampleHints.get(sampleIssue);
    const model=eligible && !hint && first.content?.type==="simulate_model"
      ? await delegate.model(first.content.program,drawings?.[0],failures===0) : undefined;
    let ops=Array.isArray(beat?.ops) && beat.ops.map((op,index)=>{
      if(op?.content?.type==="direct_cache"){
        if(beat.version!==1 || beat.beatNo!==1 || beat.baseRev!==0 || beat.ops.length!==1 ||
          op.type!=="create" || op.alias!=="cache" || op.cause!==undefined){
          error="Use direct_cache only for a single new cache scene.";
          return op;
        }
        try{
          const result=cacheScene(prompt,op.content.plan);
          simulation=result.views;
          modelSummary=result.summary;
        }catch(e){
          if(!(e instanceof InvalidSimulation))throw e;
          error=e.message;
        }
        return op;
      }
      if(op?.content?.type==="direct_mechanism"){
        if(beat.version!==1 || beat.beatNo!==1 || beat.baseRev!==0 || beat.ops.length!==1 ||
           op.type!=="create" || op.alias!=="lesson" || textOnlyRequest(prompt)){
          error="Use one mechanism in a new visual scene.";
          return op;
        }
        try{
          const plan=planVisual(prompt);
          if(plan.renderer?.kind==="paths"){
            const pair=routeAlternatives(op.content.plan,plan.count,plan.actorCount);
            lesson={ops:pair.map((scene,i)=>({type:"create",alias:i?"alternative":"lesson",
              ...(i && {cause:"@lesson"}),content:{type:"spawn_performance",...scene}})),
              summary:"Simulated comparison. A is the reference. B is hypothetical.\n\n"+
                comparisonSummary(...pair.map(scene=>scene.cues.map(c=>c.caption)))};
            return op;
          }
          if(plan.network){
            const scene=compileRoutes(op.content.plan,plan.count,plan.actorCount);
            lesson={ops:[{...op,content:{type:"spawn_performance",...scene}}],
              summary:scene.cues.map(c=>c.caption).join("\n\n")};
            return op;
          }
          if(switching(prompt) && !op.content.plan?.rig?.contact)throw Error("Missing contact");
          const film=spatialFilm(op.content.plan,undefined,plan.topic);
          reviewPlan(plan,film);
          simulation=plan.renderer?.kind==="wiring"?wiringAlternatives(film):[film];
          modelSummary=simulation.length===2?comparisonSummary(...simulation.map(s=>s.steps)):film.steps.join("\n\n");
        }catch(issue){
          rejectionCategory=mechanismIssue(issue);
          error=mechanismFeedback(issue)+" Resubmit the corrected scene.";
        }
        return op;
      }
      if(op?.content?.type==="direct_explanation"){
        if(beat.version!==1 || beat.beatNo!==1 || beat.baseRev!==0 || beat.ops.length!==1 ||
           op.type!=="create" || op.alias!=="lesson" || textOnlyRequest(prompt)){
          error="Use one lesson create on the first beat of a new visual scene only.";
          return op;
        }
        try{lesson=compileExplanation(op.content.plan,prompt);}
        catch(issue){error=issue.message+" Resubmit the entire director plan.";}
        return op;
      }
      if(op?.content?.type==="simulate_model"){
        if(hint){
          error=hint+" Resubmit the model using the current tool schema.";
          return op;
        }
        if(beat.ops.length!==1 || op.type!=="create" || textOnlyRequest(prompt)){
          error="Use a single model create and respect text-only requests.";
          return op;
        }
        try{
          const result=model??simulateModel(op.content.program,drawings?.[index],failures>=1,prompt);
          simulation=result.views;
          modelSummary=result.summary;
          standardLayout=result.standard;
        }catch(e){
          if(!(e instanceof InvalidSimulation))throw e;
          error=e.message;
        }
        return op;
      }
      if(op?.content?.type==="simulate_system"){
        if(beat.ops.length!==1 || op.type!=="create" || textOnlyRequest(prompt)){
          error="Use a single create for a simulation and respect text-only requests.";
          return op;
        }
        try{
          simulation=simulate(op.content.program,prompt,drawings?.[index]);
          standardLayout=!op.content.program.layout && !op.content.program.companionLayout;
        }catch(e){
          if(!(e instanceof InvalidSimulation))throw e;
          error=e.message;
          // After a retry, discard only the layout and revalidate the entire
          // experiment. A failed input check must still block submission.
          const parsed=simulationProgram.safeParse(op.content.program);
          if(failures>=1 && parsed.success && (parsed.data.layout || parsed.data.companionLayout)){
            const {layout,companionLayout,background,...inputs}=parsed.data;
            if(companionLayout && inputs.paired===false)return op;
            if(companionLayout)inputs.paired=true;
            try{
              simulation=simulate(inputs,prompt);
              standardLayout=true;
              error=undefined;
            }catch(invalid){
              if(!(invalid instanceof InvalidSimulation))throw invalid;
              error=invalid.message;
            }
          }
        }
        return op;
      }
      if(op?.content?.type!=="author_scene")return op;
      if(++rendered>2){error="Use at most two author_scene drawings per beat.";return op;}
      const {title,background,steps}=op.content;
      const drawing=drawings?.[index];
      const prefix=(error?error+" ":"")+"Drawing "+rendered+": ";
      if(!drawing || drawing.failure){
        error=prefix+"Drawing failed. "+(drawing?.failure==="size"?"Reduce steps, marks and motion tracks to fit 16 KiB of output.":
          drawing?.failure==="input"?"Supply 2–8 captions and a nonempty draw string.":
          "Check syntax and undefined variables. Each view runs independently. Write bare JavaScript using only i, n, Math and drawing helpers, no wrapper or markdown.");
        return op;
      }
      const result=reviewArtwork({title,background,steps,frames:drawing.frames,...(drawing.tracks!==undefined && {tracks:drawing.tracks})});
      if(result.error){error=prefix+drawingFeedback(result.error,drawing.frames);return op;}
      const issue=drawingIssue(result.data);
      if(issue){error=prefix+issue;return op;}
      return {...op,content:{type:"spawn_studio",...result.data}};
    });
    if(editedContent){
      ops=[{...first,content:editedContent}];
      rendered=1;
    }
    if(simulation){
      const primary=ops[0];
      rendered=simulation.length;
      ops=simulation.map((view,i)=>({
        ...(i?{type:"create",alias:primary.alias==="output"?"secondary":"output",cause:"@"+primary.alias}:primary),
        content:{type:"spawn_studio",...view}
      }));
    }
    if(rendered===2 && error)error+=" Resubmit both drawings. Keep valid parts unchanged.";
    if(rendered===2 && !error && !simulation){
      const [first,second]=ops.filter((_,i)=>beat.ops[i]?.content?.type==="author_scene");
      if(first.content.steps.length!==second.content.steps.length)
        error="Use the same number of steps for both linked drawings.";
    }
    if(lesson){
      if(eligible && first.content.type==="direct_explanation")lesson=await delegate.stage(first.content.plan,lesson)??lesson;
      ops=lesson.ops;
      rendered=ops.length;
      modelSummary=lesson.summary;
    }
    if(rendered && !error && Buffer.byteLength(JSON.stringify(ops))>28672)
      error="Simplify the drawing pair to fit a combined 28 KiB.";
    let receipt=error?{error}:await submit(rendered?{...beat,ops}:beat);
    if(receipt.error){
      const kind=beat.ops?.[0]?.content?.type;
      meter?.rejected(!error?"host":["direct_cache","direct_explanation","simulate_model","simulate_system"].includes(kind)?"model":"drawing",
        error && kind==="simulate_model"?(hint?sampleIssue:failureCategory(error)):
          rejectionCategory??(error?.includes("28 KiB")?"size":undefined));
    }
    if(editSummary && !receipt.error && receipt.beatNo===1 && receipt.revision===beat.baseRev+1)
      onSimulation(editSummary);
    if(!editSummary && (simulation || lesson) && !receipt.error && receipt.beatNo===beat.beatNo && receipt.revision===beat.baseRev+ops.length){
      const ids=ops.map(op=>receipt.refMap?.[op.alias]);
      if(ids.every(id=>typeof id==="string" && id) && ids.includes(receipt.nodeId) && new Set(ids).size===ids.length){
        const summary=modelSummary??simulation[0].steps.map((step,i)=>[step,simulation[1]?.steps[i]].filter(Boolean).join(" ")).join("\n\n");
        onSimulation(standardLayout?summary+"\n\nShown with the standard simulation layout.":summary);
      }
    }
    if(receipt.error && Array.isArray(beat?.ops)){
      for(const op of beat.ops){
        if(op?.content?.type==="spawn_composition"){
          const {type,...props}=op.content;
          const {error}=parseComposition(props);
          if(error){
            receipt={...receipt,error:receipt.error+" "+error+" Resubmit the complete composition."};
            break;
          }
        }
        if(op?.content?.type!=="spawn_cinema")continue;
        const {type,...props}=op.content;
        const issue=cinemaIssue(props);
        if(issue){
          receipt={...receipt,error:receipt.error+" "+issue+" Keep all essential subjects and resubmit the complete scene."};
          break;
        }
      }
    }
    if(receipt.error===undefined) failures=0;
    else if(++failures===3) return {...receipt,error:receipt.error+" "+stop};
    return receipt;
  };
}

// Fresh transfers are a single declarative tool with no executable drawing,
// SDK state, evidence or other tools. Leave all other turns on the bridge.
// Windows sets createNote and sceneTurn from the same legacy flag. Only a
// scene turn supplies submitBeat, which is the actual capability we need.
export function directTransferEligible({handoff,utterance,delegate,meter,submitBeat,evidence}){
  // These tools return a complete single mechanism. The existing broker
  // can validate and commit them without warming a separate SDK session.
  const plan=planVisual(utterance??"");
  return !!(submitBeat && evidence==null && meter?.policy.directScenes &&
    delegate?.director?.qualitative && handoff.turn && handoff.revision===0 &&
    !handoff.scope && !handoff.continuation && independentBrief(handoff,utterance??"") && !handoff.nodes?.length &&
    plan.renderer?.fast);
}

async function directTransfer({utterance,model,send,deadline,admitBeat,summary,handoff}){
  const name="mcp__scene__submit_beat";
  const messages=[{role:"user",content:utterance}],history=[];
  for(let attempt=0;attempt<3;attempt++){
    deadline.throwIfAborted();
    const request=boundedMessages({model,messages,tools:[{name}],max_tokens:4096},model,false,undefined,history);
    if(!request || Buffer.byteLength(JSON.stringify(request))>256*1024)throw Error("Unauthorized provider request");
    const response=await send(request,deadline);
    const answer=await response.json();
    deadline.throwIfAborted();
    const calls=answer.content?.filter(block=>block.type==="tool_use")??[];
    const call=calls[0],beat=call?.input;
    if(!response.ok || calls.length!==1 || call.name!==name ||
      beat?.ops?.length!==1 || beat.ops[0]?.content?.type!=="direct_mechanism" ||
      Buffer.byteLength(JSON.stringify(beat))>32768)throw Error("Invalid transfer proposal");
    const receipt=await admitBeat(beat);
    deadline.throwIfAborted();
    if(receipt.error===undefined){
      // Never replay an unconfirmed commit. limitBeatRepairs publishes the
      // exact saved captions only after matching ordinal, revision and IDs.
      const text=summary();
      if(!text)throw Error("Unconfirmed transfer receipt");
      return {turn:handoff.turn,revision:handoff.revision,text};
    }
    const text=JSON.stringify(receipt);
    history.push({beat,text});
    messages.push({role:"assistant",content:[call]},
      {role:"user",content:[{type:"tool_result",tool_use_id:call.id,content:text}]});
  }
  return {turn:handoff.turn,revision:handoff.revision,
    text:"I couldn’t verify the animation after three attempts. No scene was saved. Try a shorter sequence or ask for a text explanation."};
}

// One native bridge per general turn. The caller owns admission, model selection and
// the provider credential. The Windows child receives a private environment.
export async function runWindowsTurn({ executable, resources, handoff, utterance, evidence, createNote = false, submitBeat, completeBeat, model, send, signal, geminiThinking = false, meter, delegate,work,activity }) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(work?600_000:180_000)]);
  deadline.throwIfAborted();
  const scoped = evidence != null;
  if (scoped && (!handoff.scope || handoff.scope.revision !== handoff.revision ||
      typeof evidence.text !== "string" || [...evidence.text].length > 4096 ||
      typeof evidence.truncated !== "boolean" ||
      [...evidence.text].slice(0, 160).join("") !== handoff.scope.excerpt)) {
    throw new Error("Invalid selection evidence");
  }
  let releasedEvidence;
  const beatHistory=submitBeat?[]:undefined;
  let simulationAnswer;
  const admitBeat=submitBeat && limitBeatRepairs(beat=>{
    deadline.throwIfAborted();
    return submitBeat(beat);
  },utterance,text=>{simulationAnswer=text;},meter,delegate,handoff);
  // Only the broker owns the full recording. Project the state from the
  // selected sample once, never from the latest mutable player cursor.
  let projection=handoff;
  const selected=scoped && handoff.nodes?.find(n=>n.id===handoff.scope.nodeId);
  if(selected){
    const hit=relationships(selected,handoff.scope);
    if(!hit && (handoff.scope.studioSample || handoff.scope.cueProgress!==undefined))
      throw new Error("Invalid selection evidence");
    if(hit){
      projection={...handoff,scope:{...handoff.scope,displayedState:hit.state}};
      if(hit.graph)projection.nodes=handoff.nodes.map(n=>n===selected
        ?{...n,[hit.graph.format]:undefined,graph:hit.graph}:n);
    }
  }
  if(directTransferEligible({handoff,utterance,delegate,meter,submitBeat,evidence}))
    return directTransfer({utterance,model,send,deadline,admitBeat,handoff,summary:()=>simulationAnswer});
  const bridge = spawn(executable, ["--agent-bridge", resources], {
    windowsHide: true, stdio: ["pipe", "pipe", "ignore"], env: { SystemRoot: process.env.SystemRoot,
      TEMP: process.env.TEMP, TMP: process.env.TMP, LOCALAPPDATA: process.env.LOCALAPPDATA,
      APPDATA: process.env.APPDATA, USERPROFILE: process.env.USERPROFILE },
  });
  const exited = once(bridge, "close");
  // Handle spawn and early pipe failure even while awaiting the first record.
  exited.catch(() => {});
  bridge.stdin.on("error", () => {});
  const replies = createInterface({ input: bridge.stdout, crlfDelay: Infinity });
  function write(frame) {
    deadline.throwIfAborted();
    if (!bridge.stdin.writable) throw new Error("Agent bridge closed");
    bridge.stdin.write(JSON.stringify(frame) + "\n");
  }
  const sdkInput = frame => write({ kind: "sdkInput", text: JSON.stringify(frame) + "\n" });
  let fallback;
  const stop = () => {
    // Arm the watchdog even when stdout is silent and the read loop is pending.
    fallback ??= setTimeout(() => bridge.kill(), 15_000);
    if (!bridge.stdin.writableEnded) bridge.stdin.end();
  };
  deadline.addEventListener("abort", stop, { once: true });
  let requests = 0;
  let pendingWork=0,activityBytes=0,bridgeFailure;
  function concurrent(p){
    if(++pendingWork>32)throw Error("Too many pending requests");
    void p.catch(error=>{bridgeFailure=error;stop();}).finally(()=>pendingWork--);
  }
  async function forward(id,message){
    const response=await send(message,deadline);
    if(!response.ok){
      await response.body?.cancel();
      sdkInput({kind:"response",id,status:response.status,bodyBase64:"e30="});
      return;
    }
    let size=0;
    for await(const chunk of response.body){
      if((size+=chunk.length)>1024*1024)throw Error("Provider response too large");
      if(chunk.length)sdkInput({kind:"stream",id,chunk:Buffer.from(chunk).toString("base64")});
    }
    sdkInput({kind:"stream",id});
  }
  let spawned = false;
  let ready = false;
  try {
    for await (const line of replies) {
      deadline.throwIfAborted();
      if(bridgeFailure)throw bridgeFailure;
      const record = JSON.parse(line);
      if (record.error) throw new Error("Invalid worker frame");
      if (record.peer === "cli") {
        trace("CLI output received");
        sdkInput(record.exit === undefined ? { kind: "cliOutput", text: record.text } : { kind: "cliExit", code: record.exit });
        continue;
      }
      if (record.peer !== "sdk") throw new Error("Unknown agent peer");
      if (record.exit !== undefined) throw new Error("SDK worker exited with code " + record.exit);
      const event = JSON.parse(record.text);
      if (["ready", "spawn", "provider", "done", "failed", "cliInput", "cliEnd", "cliKill"].includes(event.kind)) trace("SDK %s", event.kind);
      if (event.kind === "ready" && !ready) {
        ready = true;
        sdkInput({ handoff:projection, utterance, model, canReadSelection: scoped, createNote, sceneTurn:!!submitBeat,work:work?.config,reportActivity:!!activity });
      } else if(ready && work && event.kind==="work" && Number.isSafeInteger(event.id)){
        if(event.name==="store")trace("Session mirror operation");
        concurrent(work.call(event.name,event.input).then(result=>sdkInput({kind:"workReply",id:event.id,result})));
      } else if(spawned && event.kind==="activity" && activity){
        const a=event.activity;
        if(typeof a?.text==="string" && ["answer","reset","tool","finished","compacting","specialist","todos","toolFailed"].includes(a.phase)
          && (activityBytes+=a.text.length+32)<=196608){
          const scoped=typeof a.agent==="string" && /^[\w-]{1,100}$/.test(a.agent) &&
            typeof a.role==="string" && /^[\w-]{1,100}$/.test(a.role) &&
            (a.phase==="specialist"?["Started","Finished"].includes(a.text):
              ["tool","toolFailed"].includes(a.phase) && ["list","read","search","skill"].includes(a.text));
          activity({phase:a.phase,text:a.text.slice(0,8192),...(scoped?{agent:a.agent,role:a.role}:{})});
        }
      } else if(work && event.kind==="failed"){
        throw Error(["budget","turns","format","mirror"].includes(event.code)?event.code:"worker");
      } else if (event.kind === "spawn" && ready && !spawned) {
        spawned = true;
        write(event);
      } else if (spawned && ["cliInput", "cliEnd", "cliKill"].includes(event.kind)) {
        write(event);
      } else if (spawned && event.kind === "readSelection" && scoped && requests > 0 && releasedEvidence === undefined &&
          event.turn === handoff.turn && event.revision === handoff.revision) {
        releasedEvidence = JSON.stringify({ text: evidence.text, truncated: evidence.truncated });
        sdkInput({ kind: "selection", text: releasedEvidence });
      } else if(spawned && event.kind==="submitBeat" && admitBeat && requests>0 &&
        event.turn===handoff.turn && beatHistory.length<18 && Buffer.byteLength(JSON.stringify(event.beat))<=32768){
        const receipt=await admitBeat(event.beat,event.drawings);
        deadline.throwIfAborted();
        const summary=simulationAnswer??completeBeat?.(event.beat,receipt);
        if(summary)return {turn:handoff.turn,revision:handoff.revision,text:summary};
        const text=JSON.stringify(receipt);
        beatHistory.push({beat:event.beat,text});
        sdkInput({kind:"beatReceipt",text});
      } else if (spawned && event.kind === "provider") {
        if(work){
          if(event.id!==++requests || requests>24 || event.message?.model!==model)throw Error("Unauthorized provider request");
          concurrent(forward(event.id,event.message));
          continue;
        }
        const message = boundedMessages(event.message, model, scoped, releasedEvidence,beatHistory,geminiThinking);
        if (!message || event.id !== ++requests || requests > (submitBeat?12:4) ||
            Buffer.byteLength(JSON.stringify(message)) > 256 * 1024) throw new Error("Unauthorized provider request");
        const response = await send(message, deadline);
        const chunks = [];
        let size = 0;
        if (!response.ok) await response.body?.cancel();
        else for await (const chunk of response.body) {
          size += chunk.length;
          if (size > 1024 * 1024) throw new Error("Provider response too large");
          chunks.push(chunk);
        }
        sdkInput({ kind: "response", id: event.id, status: response.status,
          bodyBase64: response.ok ? Buffer.concat(chunks).toString("base64") : "e30=" });
      } else if (event.kind === "done" && requests > 0 && event.answer?.turn === handoff.turn &&
          event.answer.revision === handoff.revision && typeof event.answer.text === "string" &&
          event.answer.text.length <= (work?24000:8192) && event.answer.text.trim()) {
        const u=event.answer.usage;
        const usage=work && u && [u.input,u.output,u.turns].every(v=>Number.isSafeInteger(v)&&v>=0) &&
          Number.isFinite(u.cost) && u.cost>=0?{input:u.input,output:u.output,turns:u.turns,cost:u.cost}:undefined;
        return {turn:handoff.turn,revision:handoff.revision,text:event.answer.text,...(usage && {usage})};
      } else throw new Error("Agent turn did not complete");
    }
    deadline.throwIfAborted();
    throw bridgeFailure??new Error("Agent bridge exited without a result");
  } finally {
    deadline.removeEventListener("abort", stop);
    stop();
    try { await exited; } finally { clearTimeout(fallback); replies.close(); }
  }
}
