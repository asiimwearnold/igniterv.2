import ExcelJS from "exceljs";
import type { ImportSpec } from "./specs";

export type ParsedRow = { n: number; values: Record<string, string> };

export type ImportError = { row: number; column: string; message: string };

const MAX_BYTES = 2 * 1024 * 1024;

/** A client-input error that should surface as a 400, not a 500. */
export class ImportRequestError extends Error {
  status = 400;
}

function cellToString(value: unknown): string {
  if (value == null) return "";
  if (value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  if (typeof value === "object") {
    const rec = value as { text?: unknown; result?: unknown; richText?: unknown };
    if (Array.isArray(rec.richText)) {
      return (rec.richText as { text?: string }[])
        .map((r) => r.text ?? "")
        .join("");
    }
    if (rec.result != null) return cellToString(rec.result);
    if (rec.text != null) return String(rec.text);
    return "";
  }
  return String(value).trim();
}

/** Read the uploaded .xlsx from a FormData request, enforcing size/type caps. */
export async function readUploadedFile(request: Request): Promise<Buffer> {
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new ImportRequestError("Attach a .xlsx file.");
  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    throw new ImportRequestError("Only .xlsx files are supported.");
  }
  if (file.size > MAX_BYTES) throw new ImportRequestError("File is too large (max 2 MB).");
  return Buffer.from(await file.arrayBuffer());
}

/** Parse a workbook into row objects keyed by spec column key. */
export async function parseWorkbook(
  buffer: Buffer,
  spec: ImportSpec,
): Promise<ParsedRow[]> {
  const wb = new ExcelJS.Workbook();
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await wb.xlsx.load(buffer as any);
  } catch {
    throw new ImportRequestError("Could not read that file. Save it as a .xlsx and try again.");
  }

  const ws = wb.getWorksheet("Data") ?? wb.worksheets[0];
  if (!ws) throw new ImportRequestError("The workbook has no worksheet.");

  const keyByHeader = new Map<string, string>();
  for (const col of spec.columns) {
    keyByHeader.set(col.header.trim().toLowerCase(), col.key);
  }

  const headerIndex = new Map<string, number>();
  ws.getRow(1).eachCell({ includeEmpty: false }, (cell, colNumber) => {
    const key = keyByHeader.get(cellToString(cell.value).toLowerCase());
    if (key) headerIndex.set(key, colNumber);
  });

  const missing = spec.columns.filter((c) => c.required && !headerIndex.has(c.key));
  if (missing.length) {
    throw new ImportRequestError(`Missing required column(s): ${missing.map((c) => c.header).join(", ")}`);
  }

  const rows: ParsedRow[] = [];
  ws.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const values: Record<string, string> = {};
    for (const [key, colNumber] of headerIndex) {
      values[key] = cellToString(row.getCell(colNumber).value);
    }
    if (Object.values(values).every((v) => v === "")) return;
    rows.push({ n: rowNumber, values });
  });

  if (rows.length === 0) throw new ImportRequestError("The sheet has no data rows.");
  if (rows.length > 500) throw new ImportRequestError("Too many rows (max 500 per import).");
  return rows;
}

// ── Coercion helpers ─────────────────────────────────────────────────────

export function text(values: Record<string, string>, key: string): string | undefined {
  const v = values[key]?.trim();
  return v ? v : undefined;
}

export function num(values: Record<string, string>, key: string): number | undefined {
  const v = values[key]?.trim();
  if (!v) return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

export function int(values: Record<string, string>, key: string): number | undefined {
  const n = num(values, key);
  return n === undefined ? undefined : Math.trunc(n);
}

export function yesNo(values: Record<string, string>, key: string): boolean | undefined {
  const v = values[key]?.trim().toLowerCase();
  if (!v) return undefined;
  return v === "yes" || v === "true" || v === "1" || v === "pass";
}

export function list(values: Record<string, string>, key: string): string[] {
  const v = values[key] ?? "";
  return v
    .split(/[,\n|]/)
    .map((s) => s.trim())
    .filter(Boolean);
}
