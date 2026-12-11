import assert from "node:assert/strict";
import test from "node:test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runWindowsTurn } from "../services/scene-controller/windows-turn.mjs";

const executable = fileURLToPath(new URL("../target/debug/dyui-desktop.exe", import.meta.url));
const resources = fileURLToPath(new URL("../target/debug/controller", import.meta.url));
const model = "claude-sonnet-4-6";
const handoff = { type: "open", version: 1, revision: 7, turn: "01J00000000000000000000001",
  nodes: [{ id: "note", kind: "prose", excerpt: "Apples ripen in September." }], scope: null, tools: [] };
const options = { executable, resources, model, handoff, utterance: "When do the apples ripen?" };

async function packagedQuestion(t, question, onBeat) {
  const env = { DYUI_AGENT_MODEL: model, DYUI_ANTHROPIC_API_KEY: "fixture-only" };
  if(process.env.DYUI_TEST_TRACE)env.NODE_DEBUG="dyui-turn";
  for (const key of ["SystemRoot", "LOCALAPPDATA", "APPDATA", "USERPROFILE", "TEMP", "TMP"]) {
    if (process.env[key]) env[key] = process.env[key];
  }
  const preload = new URL("./agent-provider-fixture.mjs", import.meta.url).href;
  const child = spawn(join(resources, "node.exe"), ["--import", preload, join(resources, "provider-runner.mjs"), executable, resources],
    { env, windowsHide: true, timeout: 190_000, stdio: ["pipe", "pipe", process.env.DYUI_TEST_TRACE?"inherit":"ignore"] });
  t.after(() => child.kill());
  const exited = once(child, "close");
  const chunks = [];
  if(onBeat){
    const lines=createInterface({input:child.stdout,crlfDelay:Infinity});
    lines.on("line",line=>{
      const frame=JSON.parse(line);
      if(frame.kind==="beat"){
        if(process.env.DYUI_TEST_TRACE)console.log("Fixture received beat",frame.beat.beatNo);
        child.stdin.write(JSON.stringify({kind:"receipt",receipt:onBeat(frame.beat)})+"\n");
      }else if(frame.kind==="answer"){chunks.push(Buffer.from(JSON.stringify(frame.answer)));}
    });
  }else child.stdout.on("data", chunk => chunks.push(chunk));
  child.stdin.write(JSON.stringify(question) + "\n");
  const [code] = await exited;
  assert.equal(code, 0);
  return JSON.parse(Buffer.concat(chunks));
}

test("the packaged provider runner answers while its native cancellation pipe stays open", async t => {
  const reply = await packagedQuestion(t, { handoff, utterance: options.utterance });
  assert.deepEqual(reply, { turn: handoff.turn, revision: 7, text: "In September." });
});

test("the packaged SDK receives native receipts between two visual beats",async t=>{
  const beats=[];
  const answer=await packagedQuestion(t,{handoff,utterance:"Animate an eclipse",sceneTurn:true,createNote:true},beat=>{
    beats.push(beat);
    return {revision:7+beats.length,beatNo:beats.length,refMap:{}};
  });
  assert.deepEqual(beats.map(b=>[b.beatNo,b.baseRev,b.ops[0].type]),[[1,7,"create"],[2,8,"update"]]);
  assert.equal(answer.text,"The Moon crosses the Sun.");
});

test("a scoped SDK turn reads the witnessed selection through the broker", async t => {
  const excerpt = "A".repeat(160);
  const scope = { nodeId: "note", revision: 7, contentVersion: "fixture-version", excerpt };
  const evidence = { text: excerpt + "Orchard number seven.", truncated: false };
  const answer = await packagedQuestion(t, { handoff: { ...handoff, scope }, evidence, utterance: "Read the selection" });
  assert.deepEqual(answer, { turn: handoff.turn, revision: 7, text: "Orchard number seven." });
});

test("an explicit creation turn returns a prose proposal through the pinned SDK", async t => {
  const reply = await packagedQuestion(t, { handoff, createNote: true, utterance: "Draft a harvest note" });
  assert.equal(reply.turn, handoff.turn);
  assert.equal(reply.revision, 7);
  assert.deepEqual(JSON.parse(reply.text), { type: "spawn_prose", text: "Local harvest" });
});

test("the packaged SDK can propose a flow without geometry or code", async t => {
  const reply = await packagedQuestion(t, { handoff, createNote: true, utterance: "Show the harvest process" });
  assert.deepEqual(JSON.parse(reply.text), { type: "spawn_flow", steps: ["Pick", "Sort", "Pack"] });
});

test("cancelling during provider I/O closes the Windows turn", async () => {
  const controller = new AbortController();
  let reached = false;
  const pending = runWindowsTurn({ ...options, signal: controller.signal, send: (_, signal) => {
    reached = true;
    return new Promise((_, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      setImmediate(() => controller.abort(new Error("Turn cancelled")));
    });
  } });
  await assert.rejects(pending, /Turn cancelled/);
  assert.equal(reached, true);
});
