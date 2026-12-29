import { EventEmitter } from "node:events";
import { PassThrough, Writable } from "node:stream";
import { createInterface } from "node:readline";
import { resolve } from "node:path";
import {cpSync,existsSync} from "node:fs";
import { connect } from "node:net";
import { openTurnGateway } from "./ingress.mjs";
import { runAgentTurn,WorkFailure } from "./src/turn.ts";
import {stageSkill,stagePlugin} from "./src/skill.ts";

const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
const lines = input[Symbol.asyncIterator]();
const send = frame => process.stdout.write(JSON.stringify(frame) + "\n");
function verifyHostIsolation(host, port) {
  return new Promise((resolve, reject) => {
    const socket = connect({ host, port: Number(port) });
    const denied = () => { socket.destroy(); resolve(); };
    socket.once("connect", () => { socket.destroy(); reject(new Error("Host loopback is accessible")); });
    socket.once("error", error => {
      if (["EACCES", "EPERM", "ETIMEDOUT"].includes(error.code)) denied();
      else reject(error);
    });
    socket.setTimeout(1500, denied);
  });
}
await verifyHostIsolation("127.0.0.1", process.env.DYUI_HOST_PORT);
if (process.env.DYUI_HOST_PORT_V6) await verifyHostIsolation("::1", process.env.DYUI_HOST_PORT_V6);
send({ kind: "ready" });
const controller = new AbortController();
const first = await lines.next();
if (first.done) throw new Error("Missing turn");
const { handoff, utterance, model, canReadSelection, createNote,sceneTurn,work,reportActivity } = JSON.parse(first.value);
const pendingWork=new Map();
let nextCall=0;
function call(name,input){
  const id=++nextCall,p=Promise.withResolvers();
  pendingWork.set(id,p);
  send({kind:"work",id,name,input});
  return p.promise;
}
const cliPath = resolve("claude.exe");
if(work)process.env.CLAUDE_CONFIG_DIR=process.env.DYUI_CLI_CONFIG_DIR;
let cli;
let configDir;
const providers=new Map();
let selection;
let beatReply;
import {drawFrames,drawSimulation,drawModel} from "./src/author.ts";
async function submitBeat(beat){
  if(beatReply) throw new Error("A scene beat is already pending");
  beatReply=Promise.withResolvers();
  const drawings=[];
  let programs=0;
  for(const [index,op] of beat.ops.entries()){
    if(["simulate_system","simulate_model"].includes(op?.content?.type) && beat.ops.length===1){
      const draw=op.content.type==="simulate_model"?drawModel:drawSimulation;
      drawings[index]=await draw(op.content.program).catch(error=>({
        failure:error.message==="Guest output limit"?"size":"evaluation"
      }));
      break;
    }
    if(op?.content?.type!=="author_scene")continue;
    if(++programs>2)break;
    drawings[index]=await drawFrames(op.content.draw,op.content.steps?.length).catch(error=>({
      failure:error.message==="Guest output limit"?"size":error.message==="Invalid drawing input"?"input":"evaluation"
    }));
  }
  send({kind:"submitBeat",turn:handoff.turn,beat,drawings});
  return beatReply.promise;
}
function readSelection() {
  if (!selection) {
    selection = Promise.withResolvers();
    send({ kind: "readSelection", turn: handoff.turn, revision: handoff.revision });
  }
  return selection.promise;
}
let sequence = 0;
const gateway = await openTurnGateway({ model, sceneTurn, work:!!work,signal: controller.signal, send(message) {
  return new Promise((resolve, reject) => {
    providers.set(++sequence,{resolve,reject});
    send({ kind: "provider", id: sequence, message });
  });
} });

function spawn(options) {
  if (cli || options.command !== cliPath) throw new Error("Unexpected SDK executable");
  cli = Object.assign(new EventEmitter(), {
    stdout: new PassThrough(), killed: false, exitCode: null,
    stdin: new Writable({
      write(chunk, _, done) { send({ kind: "cliInput", text: chunk.toString("utf8") }); done(); },
      final(done) { send({ kind: "cliEnd" }); done(); },
    }),
    kill() { this.killed = true; send({ kind: "cliKill" }); return true; },
  });
  configDir=options.env.CLAUDE_CONFIG_DIR;
  if(work?.resume){
    // The SDK materializes the scoped transcript in a separate configuration
    // tree. Only copy project records inside the current disposable sandbox.
    const source=resolve(configDir,"projects","dyui-work");
    if(!existsSync(resolve(source,(work.parent??work.session)+".jsonl")))throw new WorkFailure("mirror");
    cpSync(source,resolve(process.env.DYUI_CLI_CONFIG_DIR,"projects","dyui-work"),{recursive:true,errorOnExist:true,force:false});
  }
  send({ kind: "spawn", args: options.args, url: gateway.url, ticket: gateway.ticket });
  return cli;
}

async function receive() {
  for await (const line of { [Symbol.asyncIterator]: () => lines }) {
    const event = JSON.parse(line);
    if(event.kind==="workReply" && pendingWork.has(event.id)){
      const p=pendingWork.get(event.id);pendingWork.delete(event.id);
      if(event.failed)p.reject(Error("Project request failed"));else p.resolve(event.result);
    } else if (event.kind === "cliOutput") {
      let text=event.text;
      if(work && text.includes('"transcript_mirror"')){
        const frame=JSON.parse(text);
        if(frame.type==="transcript_mirror"){
          // Windows can spell the sandbox directory differently in the CLI
          // and Node. Only accept the current session's known transcript names.
          const path=frame.filePath.replaceAll("\\","/");
          const parts=path.split("/");
          const name=parts.at(-1);
          const main=name===work.session+".jsonl";
          const agent=parts.at(-3)===work.session && parts.at(-2)==="subagents" && /^agent-[\w-]+\.jsonl$/.test(name);
          if(main || agent){
            const file=main?[name]:[work.session,"subagents",name];
            frame.filePath=resolve(configDir,"projects","dyui-work",...file);
            text=JSON.stringify(frame);
          }
        }
      }
      cli.stdout.write(text + "\n");
    }
    else if (event.kind === "cliExit") {
      cli.stdout.end(); cli.exitCode = event.code; cli.emit("exit", event.code, null);
    } else if(event.kind==="stream" && providers.has(event.id)){
      const p=providers.get(event.id);
      if(!p.stream)p.resolve(new Response(new ReadableStream({start(c){p.stream=c;}})));
      if(event.chunk)p.stream.enqueue(Buffer.from(event.chunk,"base64"));
      else {providers.delete(event.id);p.stream.close();}
    } else if (event.kind === "response" && providers.has(event.id)) {
      const pending = providers.get(event.id);
      providers.delete(event.id);
      pending.resolve(new Response(Buffer.from(event.bodyBase64, "base64"), { status: event.status }));
    } else if (event.kind === "selection" && selection && typeof event.text === "string") {
      selection.resolve(event.text);
    } else if(event.kind==="beatReceipt" && beatReply && typeof event.text==="string"){
      const pending=beatReply;beatReply=undefined;pending.resolve(event.text);
    } else if (event.kind === "cancel") break;
    else throw new Error("Invalid broker reply");
  }
}
const pump = receive().catch(() => {}).finally(() => {
  controller.abort();
  for(const p of pendingWork.values())p.reject(Error("Turn closed"));
  for(const p of providers.values())p.reject(new Error("Turn closed"));
  selection?.reject(new Error("Turn closed"));
  beatReply?.reject(new Error("Turn closed"));
});
try {
  if(work?.skill)work.plugin=stageSkill(process.env.DYUI_CLI_CONFIG_DIR,work.skill);
  if(work?.bundle)work.extension=stagePlugin(process.env.DYUI_CLI_CONFIG_DIR,work.bundle);
  const answer = await runAgentTurn({ cliPath, workspace: process.env.DYUI_CLI_CONFIG_DIR, model,
    work:work?{...work,call}:undefined,
    activity:reportActivity?activity=>send({kind:"activity",activity}):undefined,
    gatewayUrl: gateway.url, gatewayTicket: gateway.ticket, spawn, createNote,submitBeat:sceneTurn?submitBeat:undefined,
    readSelection: canReadSelection ? readSelection : undefined }, handoff, utterance, controller.signal);
  send({ kind: "done", answer });
} catch(error) {
  send({ kind: "failed",code:error instanceof WorkFailure?error.message:undefined });
} finally {
  gateway.close();
  input.close();
  process.stdin.destroy();
  await pump;
}
