import { createInterface } from "node:readline";
import { runWindowsTurn } from "./windows-turn.mjs";
import { anthropicMessages } from "./provider-gateway.mjs";
import { offlineProvider } from "../../tests/desktop-provider.mjs";

// Native stdin stays open for the lifetime of the admitted turn. Closing it
// cancels provider I/O and closes the bridge, including both Windows jobs.
const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
const lines = input[Symbol.asyncIterator]();
const first = await lines.next();
if (first.done) process.exit(1);
const controller = new AbortController();
let pending;
function submitBeat(beat){
  if(pending)throw new Error("Unexpected concurrent beat");
  pending=Promise.withResolvers();
  process.stdout.write(JSON.stringify({kind:"beat",beat})+"\n");
  return pending.promise;
}
void (async()=>{
  for await(const line of { [Symbol.asyncIterator]:()=>lines }){
    const reply=JSON.parse(line);
    if(!pending || reply.kind!=="receipt")throw new Error("Unexpected host reply");
    const waiting=pending;pending=undefined;waiting.resolve(reply.receipt);
  }
})().catch(()=>{}).finally(()=>{
  controller.abort();pending?.reject(new Error("Turn closed"));
});
try {
  const { handoff, utterance, evidence, createNote,sceneTurn } = JSON.parse(first.value);
  const send=DYUI_DEBUG_BUILD && process.env.DYUI_OFFLINE_SCENE_SMOKE==="1"
    ? offlineProvider(handoff,utterance) : anthropicMessages(process.env.DYUI_ANTHROPIC_API_KEY);
  const answer = await runWindowsTurn({ executable: process.argv[2], resources: process.argv[3],
    model: process.env.DYUI_AGENT_MODEL, send,
    signal: controller.signal, handoff, utterance, evidence, createNote,submitBeat:sceneTurn?submitBeat:undefined });
  process.stdout.write(JSON.stringify(sceneTurn?{kind:"answer",answer}:answer)+"\n");
} catch {
  process.exitCode = 1;
} finally {
  input.close();
  process.stdin.destroy();
}
