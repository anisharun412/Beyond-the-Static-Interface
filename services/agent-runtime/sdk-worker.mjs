import { EventEmitter } from "node:events";
import { PassThrough, Writable } from "node:stream";
import { createInterface } from "node:readline";
import { resolve } from "node:path";
import { connect } from "node:net";
import { openTurnGateway } from "./ingress.mjs";
import { runAgentTurn } from "./src/turn.ts";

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
const { handoff, utterance, model, canReadSelection, createNote,sceneTurn } = JSON.parse(first.value);
const cliPath = resolve("claude.exe");
let cli;
let provider;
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
const gateway = await openTurnGateway({ model, sceneTurn, signal: controller.signal, send(message) {
  if (provider) throw new Error("Provider already busy");
  return new Promise((resolve, reject) => {
    provider = { resolve, reject, id: ++sequence };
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
  send({ kind: "spawn", args: options.args, url: gateway.url, ticket: gateway.ticket });
  return cli;
}

async function receive() {
  for await (const line of { [Symbol.asyncIterator]: () => lines }) {
    const event = JSON.parse(line);
    if (event.kind === "cliOutput") cli.stdout.write(event.text + "\n");
    else if (event.kind === "cliExit") {
      cli.stdout.end(); cli.exitCode = event.code; cli.emit("exit", event.code, null);
    } else if (event.kind === "response" && provider?.id === event.id) {
      const pending = provider;
      provider = undefined;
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
  provider?.reject(new Error("Turn closed"));
  selection?.reject(new Error("Turn closed"));
  beatReply?.reject(new Error("Turn closed"));
});
try {
  const answer = await runAgentTurn({ cliPath, workspace: process.env.LOCALAPPDATA, model,
    gatewayUrl: gateway.url, gatewayTicket: gateway.ticket, spawn, createNote,submitBeat:sceneTurn?submitBeat:undefined,
    readSelection: canReadSelection ? readSelection : undefined }, handoff, utterance, controller.signal);
  send({ kind: "done", answer });
} catch {
  send({ kind: "failed" });
} finally {
  gateway.close();
  input.close();
  process.stdin.destroy();
  await pump;
}
