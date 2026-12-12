// Test-only peer for the Rust integration test. stdout is reserved for the write.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { emptyScene, replay, sha256 } from "@ls/core";
import { batch, fixture } from "./scene-fixture.mjs";

let persisted;
const { controller } = fixture({
  async lookup() {},
  async commit(write) {
    process.stdout.write(JSON.stringify({ write, requestHash: await sha256(write.batch) }) + "\n");
    const response = JSON.parse(readFileSync(0, "utf8"));
    persisted = response.events;
    assert.deepEqual(persisted, write.events);
    return response.receipt;
  },
});
const receipt = await controller.submit(batch());
const restored = await replay(emptyScene("s"), [{ ...receipt.eventRange, events: persisted }]);
assert.deepEqual(controller.snapshot(), restored);
assert.equal(restored.nodes.get(receipt.refMap.title).intentQ, 700);
