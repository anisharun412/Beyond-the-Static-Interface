import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { barSeries, csvPage, csvLimits, importCsv, resolveCell } from "@ls/data-plane";

const origin = { locator: "attachment:" + "f".repeat(32), name: "regions.csv", importedAt: 1000 };
const csv = text => new TextEncoder().encode(text);
const sha = bytes => createHash("sha256").update(bytes).digest("hex");

test("a mark and a table cell resolve the same row, value, and original bytes", async () => {
  const bytes = csv('\uFEFFRegion,Amount,Amount\r\n"North, coast",1.50,50\r\n"North, coast",-2.75,60\r\n');
  const snapshot = await importCsv(origin, bytes);
  const ref = snapshot.ref;
  assert.equal(snapshot.provenance.contentHash, sha(bytes));
  assert.equal(ref.snapshotId, sha(JSON.stringify([origin.locator, sha(bytes)])));
  const bars = barSeries(snapshot, 0, 1);
  assert.deepEqual(bars.map(mark => mark.value), [1.5, -2.75]);
  assert.equal(bars[0].cell.value, "1.50");
  assert.deepEqual(bars[1].cell, resolveCell(snapshot, {ref, row: 1, column: 1}));
  assert.equal(resolveCell(snapshot, {ref, row: 1, column: 2}).value, "60");
  assert.equal(snapshot.provenance.category, "measured");
  bytes.fill(0);
  assert.equal(snapshot.rows[0][0], "North, coast");
  assert.throws(() => { snapshot.rows[0][1] = "changed"; });
});

test("chart scale covers all rows on every page and text-only files remain tables", async () => {
  const data = csv("label,value,other\n" + "East,1.00,4\n".repeat(11) + "West,-10,4\nWest,20,5");
  const first = await csvPage(origin, data, 0, null);
  const last = await csvPage(origin, data, 12, 1);
  assert.deepEqual([first.minimum, first.maximum, last.minimum, last.maximum], [-10, 20, -10, 20]);
  assert.equal(first.rows.length, 12);
  assert.deepEqual(last.values, [20]);
  assert.deepEqual((await csvPage(origin, data, 12, 2)).values, [5]);
  await assert.rejects(csvPage(origin, data, 13, 1));
  await assert.rejects(csvPage(origin, data, 0, 0));
  assert.equal((await csvPage(origin, csv("label\nEast"), 0, null)).column, null);
});

test("refresh preserves historical coordinates and refuses cross-version lookups", async () => {
  const bytes = csv('Place,Value\n"A\n""B""",10\n');
  const prior = await importCsv(origin, bytes);
  assert.equal(prior.rows[0][0], 'A\n"B"');
  const unchanged = await importCsv({...origin, importedAt: 1250}, bytes);
  const next = await importCsv({...origin, importedAt: 1500}, csv("Place,Value\nWest,20"));
  assert.deepEqual(unchanged.ref, prior.ref);
  assert.notEqual(next.ref.snapshotId, prior.ref.snapshotId);
  const selection = {ref:prior.ref, row:0, column:1};
  assert.equal(resolveCell(prior, selection).value, "10");
  assert.throws(() => resolveCell(next, selection), /different snapshot/);
  assert.throws(() => resolveCell(prior, {...selection, row:1}), /outside/);
  assert.throws(() => resolveCell(prior, {...selection, column:0.5}), /outside/);
  const other = await importCsv({...origin, locator:"attachment:"+"a".repeat(32)}, bytes);
  assert.notEqual(other.ref.snapshotId, prior.ref.snapshotId);
});

test("malformed or oversized CSVs fail as a whole and nonnumeric cells stay text", async () => {
  for (const bytes of [csv("a,b\n1"), csv("a,b\n1,2,3"), csv('a\n"unclosed'), csv("a,\nx,2"),
    csv("a\n"), csv("a\nx\u0000"), new Uint8Array([0xff]), new Uint8Array(csvLimits.bytes + 1),
    csv("a\n" + "1\n".repeat(csvLimits.rows + 1))]) {
    await assert.rejects(importCsv(origin, bytes));
  }
  for (const raw of [" ", "N/A", "Infinity", "0x10", "1e400", "1e-400", "9007199254740993", "=1+1"]) {
    const snapshot = await importCsv(origin, csv("name,value\nA,"+raw));
    assert.throws(() => barSeries(snapshot, 0, 1), /row 1, column 2/);
    assert.equal(snapshot.rows[0][1], raw);
  }
});
