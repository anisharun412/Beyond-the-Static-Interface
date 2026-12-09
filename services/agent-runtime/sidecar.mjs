import { readSync, writeSync } from "node:fs";
import { acknowledgeHandoff } from "./src/index.ts";

// A private pipe carries one bounded envelope. EOF terminates the turn.
const buffer = Buffer.alloc(32 * 1024 + 1);
let length = 0;
while (length < buffer.length) {
  const count = readSync(0, buffer, length, buffer.length - length, null);
  if (count === 0) break;
  length += count;
}
if (length === buffer.length) throw new Error("Oversized agent handoff");
const reply = acknowledgeHandoff(JSON.parse(buffer.toString("utf8", 0, length)));
const bytes = Buffer.from(JSON.stringify(reply));
for (let offset = 0; offset < bytes.length;) {
  offset += writeSync(1, bytes, offset, bytes.length - offset);
}
