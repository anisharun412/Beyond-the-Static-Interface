import assert from "node:assert/strict";
import test from "node:test";
import { auditContrast, createCatalog, describe, paragraphRegions, verify } from "@ls/catalog";
import { BackgroundController } from "@ls/scene-controller";
import { emptyScene } from "@ls/core";
import { fixture, batch, spawn } from "./scene-fixture.mjs";

test("bundled content identity binds compiled bytes, kind, version and strict props", async () => {
  const registry = await createCatalog("a".repeat(64));
  const other = await createCatalog("b".repeat(64));
  const { ref } = registry;
  assert.notEqual(ref.hash, other.ref.hash);
  assert.deepEqual((await createCatalog("a".repeat(64))).manifest(), registry.manifest());
  const manifest = registry.manifest();
  manifest.components[0].version = 8;
  assert.equal(registry.manifest().components[0].version, 1);
  const props = { text: "Heading", headingLevel: 2 };
  assert.ok(registry.accepts(ref, props));
  for (const identity of [other.ref, { ...ref, kind: "chart" }, { ...ref, version: 2 }, { ...ref, componentId: "other" }])
    assert.equal(registry.accepts(identity, props), false);
  for (const invalid of [{ text: " " }, { text: "a", style: {} }, { ...props, headingLevel: 8 }, { text: "a".repeat(8193) }])
    assert.equal(registry.accepts(ref, invalid), false);
  assert.throws(() => auditContrast("#ffffff", "#fafafa"));
  assert.equal(auditContrast("#000000", "#ffffff"), 21);
  await assert.rejects(createCatalog("unverified"));
});

test("prose verifies both detail levels and refuses stale or out-of-bounds boxes", () => {
  const props = { text: "First\n\nSecond\n\nThird", headingLevel: 1 };
  const focus = describe(props, "focus"), field = describe(props, "field");
  assert.equal(focus.length, 3);
  assert.equal(field.length, 2);
  assert.equal(verify(props, "focus", field), false);
  const boxes = field.map(({ id }, i) => ({ id, x: 0, y: i * 20, w: 100, h: 20 }));
  assert.equal(paragraphRegions(field, 100, 40, boxes)[1].rect.y, 0.5);
  assert.deepEqual(paragraphRegions(field, 100, 40, boxes.toReversed()), []);
  assert.deepEqual(paragraphRegions(field, 99, 40, boxes), []);
});

test("scene controller accepts registered prose and refuses a substituted definition", async () => {
  const { host, writer } = fixture();
  const catalog = await createCatalog("c".repeat(64));
  const controller = new BackgroundController(emptyScene("s"), host, writer, catalog);
  await assert.rejects(controller.submit(batch()), { code: "E2003" });
  await controller.submit(batch([{ ...spawn(), component: catalog.ref }]));
  assert.equal(controller.snapshot().nodes.size, 1);
});
