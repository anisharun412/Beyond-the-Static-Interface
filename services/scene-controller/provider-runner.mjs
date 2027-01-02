import { createInterface } from "node:readline";
import { committedDrawingAnswer, runWindowsTurn } from "./windows-turn.mjs";
import {reviewPreview,reviewedTurnSender} from "./vision-review.mjs";
import { ChatResponseError, chatCompletions, geminiEndpoint, GeminiResponseError, GroqResponseError, usesGeminiThinking } from "./chat-completions.mjs";
import { anthropicMessages, withEffort } from "./provider-gateway.mjs";
import { offlineProvider } from "../../tests/desktop-provider.mjs";
import { createTurnMeter, TurnBudgetError } from "./turn-meter.mjs";
import { createDelegator } from "./delegation.mjs";
import { openingPublisher } from "./opening.mjs";
import {researchDirection} from "./visual-research.mjs";
import {parseVisualBrief} from "@ls/protocol";
import { evaluationVariant } from "./src/turn-policy.ts";

// Native stdin stays open for the lifetime of the admitted turn. Closing it
// cancels provider I/O and closes the bridge, including both Windows jobs.
const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
const lines = input[Symbol.asyncIterator]();
const first = await lines.next();
if (first.done) process.exit(1);
const controller = new AbortController();
let offline=false;
let pending;
let review;
let reviews=0;
let localRejection=false;
let failure = "startup";
let meter,reportMetrics,variant;
function report(){
  if(reportMetrics && meter)process.stdout.write(JSON.stringify({kind:"metrics",metrics:{...meter.report(),variant}})+"\n");
}
function submitBeat(beat){
  if(pending)throw new Error("Unexpected concurrent beat");
  pending=Promise.withResolvers();
  process.stdout.write(JSON.stringify({kind:"beat",beat})+"\n");
  return pending.promise;
}
void (async()=>{
  for await(const line of { [Symbol.asyncIterator]:()=>lines }){
    const reply=JSON.parse(line);
    if(pending && reply.kind==="review" && review && ++reviews<=3 && !pending.reviewing){
      const turn=pending;
      turn.reviewing=true;
      // Keep reading stdin so cancellation by EOF aborts the vision call too.
      void review(reply.preview).then(verdict=>{
        if(pending===turn && !controller.signal.aborted)
          process.stdout.write(JSON.stringify({kind:"verdict",verdict})+"\n");
      });
      continue;
    }
    if(!pending || reply.kind!=="receipt")throw new Error("Unexpected host reply");
    localRejection=typeof reply.receipt?.error==="string";
    const waiting=pending;pending=undefined;waiting.resolve(reply.receipt);
  }
})().catch(()=>{}).finally(()=>{
  controller.abort();pending?.reject(new Error("Turn closed"));
});
try {
  const inputTurn=JSON.parse(first.value);
  const { handoff, evidence, createNote,sceneTurn,reportProgress,effort } = inputTurn;
  reportMetrics=inputTurn.reportMetrics===true;
  const protocol=process.env.DYUI_PROVIDER_PROTOCOL, endpoint=process.env.DYUI_PROVIDER_ENDPOINT;
  const model=process.env.DYUI_AGENT_MODEL, key=process.env.DYUI_ANTHROPIC_API_KEY;
  const preview=text=>process.stdout.write(JSON.stringify({kind:"preview",text})+"\n");
  meter=createTurnMeter({protocol,endpoint,model,sceneTurn,signal:controller.signal,preview:reportProgress?preview:undefined});
  // The native host clears the environment and writes the outer envelope.
  // Never consult model messages, scene data or the user's prompt for this.
  const fixtureEnv=process.env.DYUI_OFFLINE_SCENE_SMOKE==="1";
  offline=inputTurn.offlineFixture===true;
  const {question:utterance,reference:brief}=sceneTurn && !offline && protocol==="openai"
    ?parseVisualBrief(inputTurn.utterance):{question:inputTurn.utterance};
  if(offline!==fixtureEnv || (offline && (key || endpoint || protocol)))throw Error("Invalid fixture context");
  if(sceneTurn && meter.policy.previewEligible && !offline)
    review=preview=>reviewPreview({protocol,endpoint,key,prompt:handoff.continuation?.originalPrompt??utterance,
      preview,userSelection:!!handoff.scope,signal:controller.signal,request:meter.review});
  variant=evaluationVariant(inputTurn,!offline && meter.policy.directScenes);
  const original=variant==="original";
  let reference=brief;
  if(brief && !variant && !offline && meter.policy.directScenes && handoff.revision===0 &&
    !handoff.scope && !handoff.continuation && !handoff.nodes?.length && utterance.length<=512 &&
    (brief.sources || (brief.observation.startsWith("“") && brief.source.includes("https://en.wikipedia.org/w/index.php?oldid=")))){
    const plan=await researchDirection({meter,model,key,endpoint,signal:controller.signal,question:utterance,reference:brief});
    if(plan?.conflict)reference=undefined;
    else if(plan)reference={...brief,plan};
  }
  const offer=!offline && !original && reportProgress && openingPublisher({...inputTurn,utterance},meter.policy,opening=>{
    process.stdout.write(JSON.stringify({kind:"opening",opening})+"\n");
  });
  const delegate=offline || original || variant==="director"?undefined:createDelegator({meter,offer:offer||undefined,sessionId:inputTurn.sessionId,handoff,utterance,
    endpoint,model,key,sceneTurn,reference,signal:controller.signal});
  const upstream=offline
    ? offlineProvider(handoff,utterance) : protocol==="openai"
      ? chatCompletions(endpoint,key,model,meter.generate,sceneTurn && !original && !handoff.continuation ? handoff.revision : undefined,utterance,delegate?.wantsArt,delegate?.director,reference)
      : anthropicMessages(key,endpoint,model,meter.generate);
  // Expose only a local, bounded error class. An upstream body may contain private data.
  function progress(phase) {
    if (reportProgress) process.stdout.write(JSON.stringify({kind:"progress",phase})+"\n");
  }
  const generate=reviewedTurnSender(upstream,progress);
  async function send(message, signal) {
    failure = "worker";
    meter.beginRequest();
    progress("request");
    let response;
    try {
      const afterCheck=reviews>0 || (localRejection && protocol==="openai" &&
        endpoint==="https://api.groq.com/openai/v1/chat/completions");
      response = await generate(withEffort(message,model,protocol?{protocol,endpoint}:undefined,effort), signal, afterCheck);
    } catch (error) {
      failure = error instanceof TurnBudgetError ? "turn_budget"
        : error instanceof ChatResponseError || error instanceof GeminiResponseError || error instanceof GroqResponseError ? error.code
        : error instanceof TypeError ? "connection" : endpoint===geminiEndpoint ? "gemini_format" : "response";
      throw error;
    }
    if (!response.ok) {
      failure = endpoint===geminiEndpoint && response.status===404 ? "gemini_model"
        : endpoint===geminiEndpoint && response.status===400 ? "gemini_request"
        : [401, 403].includes(response.status) ? "authorization"
        : response.status === 429 ? "rate_limit"
        : response.status >= 500 ? "unavailable"
        : "request";
      // This route uses a user-supplied static key. A CLI login retry
      // cannot refresh it, and could duplicate a billable operation.
      await response.body?.cancel();
      throw new Error("Provider refused request");
    }
    progress("response");
    return response;
  }
  let savedDrawing;
  async function submitDrawingOrBeat(beat){
    savedDrawing=undefined;
    const receipt=await submitBeat(beat);
    if(!receipt.error && Number.isSafeInteger(receipt.revision))meter.committed();
    savedDrawing=committedDrawingAnswer(handoff,beat,receipt);
    return receipt;
  }
  const answer = await runWindowsTurn({ executable: process.argv[2], resources: process.argv[3],
    activity:reportProgress && !offline && protocol==="openai"?event=>{
      if(["answer","reset"].includes(event.phase))
        preview(event.phase==="reset"?null:event.text.slice(0,4096).toWellFormed());
    }:undefined,
    geminiThinking:protocol==="openai" && usesGeminiThinking(endpoint,model),
    model:protocol ? "claude-sonnet-4-6" : model, send, completeBeat:upstream.completeBeat, meter, delegate,
    signal: controller.signal, handoff, utterance, evidence, createNote,submitBeat:sceneTurn?submitDrawingOrBeat:undefined })
    .catch(error=>{
      if(savedDrawing && failure==="response" && !controller.signal.aborted &&
          error?.name!=="TimeoutError" && error?.name!=="AbortError")return savedDrawing;
      throw error;
    });
  report();
  process.stdout.write(JSON.stringify(sceneTurn?{kind:"answer",answer}:answer)+"\n");
} catch (error) {
  if (offline) {
    const known = ["Unauthorized provider request", "Agent turn did not complete", "Agent bridge exited without a result",
      "Invalid selection evidence", "Invalid worker frame", "Agent bridge closed", "Provider response too large"];
    console.error(JSON.stringify({ event: "fixture_turn_failed", cause:
      known.includes(error?.message) ? error.message : "worker or transport failure" }));
  }
  if (!controller.signal.aborted) {
    if (error?.name === "TimeoutError") failure = "timeout";
    report();
    process.stdout.write(JSON.stringify({kind:"turn_error", code:failure}) + "\n");
  }
  process.exitCode = 1;
} finally {
  input.close();
  process.stdin.destroy();
}
