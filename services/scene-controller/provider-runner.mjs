import { createInterface } from "node:readline";
import { runWindowsTurn } from "./windows-turn.mjs";
import { anthropicMessages } from "./provider-gateway.mjs";

// Native stdin stays open for the lifetime of the admitted turn. Closing it
// cancels provider I/O and closes the bridge, including both Windows jobs.
const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
const lines = input[Symbol.asyncIterator]();
const first = await lines.next();
if (first.done) process.exit(1);
const controller = new AbortController();
void lines.next().then(() => controller.abort(), () => controller.abort());
try {
  const { handoff, utterance, evidence, createNote } = JSON.parse(first.value);
  const answer = await runWindowsTurn({ executable: process.argv[2], resources: process.argv[3],
    model: process.env.DYUI_AGENT_MODEL, send: anthropicMessages(process.env.DYUI_ANTHROPIC_API_KEY),
    signal: controller.signal, handoff, utterance, evidence, createNote });
  process.stdout.write(JSON.stringify(answer));
} catch {
  process.exitCode = 1;
} finally {
  input.close();
  process.stdin.destroy();
}
