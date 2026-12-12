import { parse } from "csv-parse/sync";
import type { CsvDataRef } from "@ls/protocol";

export const csvLimits = Object.freeze({ bytes: 128 * 1024, rows: 2000, columns: 64, record: 16 * 1024 });
const decoder = new TextDecoder("utf-8", { fatal: true });
const locatorPattern = /^attachment:[0-9a-f]{32}$/;

export interface CsvOrigin {
  readonly locator: string;
  readonly name: string;
  readonly importedAt: number;
}

export interface CsvSnapshot {
  readonly ref: CsvDataRef;
  readonly provenance: Readonly<CsvOrigin & { category: "measured"; mode: "actual"; contentHash: string }>;
  readonly headers: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

async function digest(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const buffer = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2, "0")).join("");
}

/** The host supplies the attachment identity and bytes. Parsing never opens a file or URL. */
export async function importCsv(origin: CsvOrigin, input: Uint8Array): Promise<CsvSnapshot> {
  const { locator, name, importedAt } = origin;
  if (!locatorPattern.test(locator) || !name.trim() || name.length > 255 || /[\\/\u0000-\u001f]/u.test(name) ||
      !Number.isSafeInteger(importedAt) || importedAt < 0) throw new Error("Invalid CSV source.");
  if (!input.length || input.length > csvLimits.bytes) throw new Error("CSV must be between 1 byte and 128 KiB.");
  const bytes = new Uint8Array(input);
  const text = decoder.decode(bytes);
  if (text.includes("\u0000")) throw new Error("CSV contains a null character.");
  const records: string[][] = parse(text, { max_record_size: csvLimits.record });
  const [headers, ...rows] = records;
  if (!headers?.length || headers.some(header => !header.trim()) || !rows.length)
    throw new Error("CSV needs a header for each column and at least one data row.");
  if (headers.length > csvLimits.columns || rows.length > csvLimits.rows)
    throw new Error("CSV exceeds 64 columns or 2,000 rows.");

  const contentHash = await digest(bytes);
  const snapshotId = await digest(new TextEncoder().encode(JSON.stringify([locator, contentHash])));
  const ref: CsvDataRef = Object.freeze({ source: "filesystem", schemaId: "csv.v1", locator, snapshotId });
  const provenance = Object.freeze({ locator, name, importedAt, category: "measured", mode: "actual", contentHash } as const);
  return Object.freeze({ ref, provenance, headers: Object.freeze(headers), rows: Object.freeze(rows.map(row => Object.freeze(row))) });
}

export interface CellAddress {
  readonly ref: CsvDataRef;
  readonly row: number;
  readonly column: number;
}

/** Resolve against the exact snapshot and positional coordinates, including repeated labels. */
export function resolveCell(snapshot: CsvSnapshot, address: CellAddress) {
  const { ref, row, column } = address;
  if (ref.locator !== snapshot.ref.locator || ref.snapshotId !== snapshot.ref.snapshotId ||
      ref.schemaId !== snapshot.ref.schemaId || ref.source !== snapshot.ref.source)
    throw new Error("The selected cell belongs to a different snapshot.");
  if (!Number.isSafeInteger(row) || row < 0 || row >= snapshot.rows.length ||
      !Number.isSafeInteger(column) || column < 0 || column >= snapshot.headers.length)
    throw new Error("The selected cell is outside this snapshot.");
  return { ref: snapshot.ref, row, column, header: snapshot.headers[column],
    value: snapshot.rows[row][column], provenance: snapshot.provenance };
}

export async function csvPage(origin:CsvOrigin, bytes:Uint8Array, offset:number, column:number|null) {
  const snapshot = await importCsv(origin,bytes);
  if (!Number.isSafeInteger(offset) || offset < 0 || offset >= snapshot.rows.length) throw new Error("Invalid row offset");
  const numericColumns:number[] = [];
  let bars: ReturnType<typeof barSeries> = [];
  for (let i=0;i<snapshot.headers.length;i++) {
    try {
      const series = barSeries(snapshot,0,i);
      numericColumns.push(i);
      if (column === i || (column == null && (!bars.length || (bars[0].cell.column === 0 && i > 0)))) bars=series;
    } catch { /* Non-numeric columns stay available in the table. */ }
  }
  if (column != null && !numericColumns.includes(column)) throw new Error("Select a numeric column");
  return {ref:snapshot.ref,name:origin.name,importedAt:origin.importedAt,headers:snapshot.headers,total:snapshot.rows.length,
    offset,rows:snapshot.rows.slice(offset,offset+12),numericColumns,column:bars[0]?.cell.column ?? null,
    minimum: bars.reduce((min, bar) => Math.min(min, bar.value), 0),
    maximum: bars.reduce((max, bar) => Math.max(max, bar.value), 0),
    values:bars.slice(offset,offset+12).map(bar=>bar.value)};
}

export function barSeries(snapshot: CsvSnapshot, labelColumn: number, valueColumn: number) {
  return snapshot.rows.map((_, row) => {
    const label = resolveCell(snapshot, { ref: snapshot.ref, row, column: labelColumn });
    const cell = resolveCell(snapshot, { ref: snapshot.ref, row, column: valueColumn });
    const text = cell.value.trim();
    const value = Number(text);
    const mantissa = text.split(/[eE]/)[0];
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?$/.test(text) ||
        !Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value)) ||
        (value === 0 && /[1-9]/.test(mantissa)))
      throw new Error(`Cannot plot row ${row + 1}, column ${valueColumn + 1} as a number.`);
    return { label, cell, value };
  });
}
