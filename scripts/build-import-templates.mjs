/**
 * Build the Excel import templates from src/lib/imports/specs.ts and write
 * them to public/templates/. One .xlsx per spec, with a "Read me" sheet and a
 * "Data" sheet (styled header, dropdowns, one example row, 200 blank rows).
 *
 * Usage:  node scripts/build-import-templates.mjs
 *         node scripts/build-import-templates.mjs --check   (fail on drift)
 */
import { mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ExcelJS from "exceljs";
import { IMPORT_SPECS } from "../src/lib/imports/specs.ts";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const OUT_DIR = join(ROOT, "public", "templates");
const CHECK = process.argv.includes("--check");

function colLetter(index) {
  let n = index;
  let s = "";
  while (n >= 0) {
    s = String.fromCharCode((n % 26) + 65) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

function buildWorkbook(spec) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Ignite RV";
  wb.created = new Date();

  const readme = wb.addWorksheet("Read me");
  readme.columns = [{ width: 90 }];
  readme.getCell("A1").value = spec.title;
  readme.getCell("A1").font = { bold: true, size: 14 };
  spec.readme.forEach((line, i) => {
    readme.getCell(`A${i + 3}`).value = line;
  });
  readme.getCell("A2").value = "Required columns are marked with an asterisk in the Data header.";

  const ws = wb.addWorksheet("Data");
  ws.columns = spec.columns.map((c) => ({
    key: c.key,
    header: `${c.header}${c.required ? " *" : ""}`,
    width: Math.max(14, Math.min(40, (c.header.length + 2) * 1.15)),
  }));

  // Style + freeze the header row.
  const header = ws.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8440A" } };
  header.alignment = { vertical: "middle" };
  header.height = 22;
  ws.views = [{ state: "frozen", ySplit: 1 }];

  // Example row + 200 pre-formatted blank rows.
  const example = ws.getRow(2);
  spec.columns.forEach((c, i) => {
    const cell = example.getCell(i + 1);
    cell.value = c.example ?? "";
    cell.alignment = { wrapText: true, vertical: "top" };
    if (c.help) cell.note = c.help;
  });
  example.font = { color: { argb: "FF666666" } };

  // Data validation dropdowns for enum columns.
  spec.columns.forEach((c, i) => {
    if (c.kind === "enum" && c.enumValues?.length) {
      const letter = colLetter(i);
      ws.dataValidations.add(`${letter}2:${letter}202`, {
        type: "list",
        allowBlank: true,
        formulae: [`"${c.enumValues.join(",")}"`],
      });
    }
    if (c.help) {
      ws.getCell(1, i + 1).note = c.help;
    }
  });

  return wb;
}

async function writeTemplate(spec) {
  const wb = buildWorkbook(spec);
  const path = join(OUT_DIR, `${spec.id}.xlsx`);
  if (CHECK) {
    if (!existsSync(path)) throw new Error(`template missing: ${spec.id}.xlsx`);
    const existing = await new ExcelJS.Workbook().xlsx.readFile(path);
    const existingData = existing.getWorksheet("Data");
    const newData = wb.getWorksheet("Data");
    if (!existingData || !newData) throw new Error(`bad template: ${spec.id}`);
    const existingHeaders = existingData.getRow(1).values.slice(1).map((v) => String(v ?? "").trim());
    const newHeaders = newData.getRow(1).values.slice(1).map((v) => String(v ?? "").trim());
    if (JSON.stringify(existingHeaders) !== JSON.stringify(newHeaders)) {
      throw new Error(`template drift in ${spec.id}.xlsx headers`);
    }
    return;
  }
  mkdirSync(OUT_DIR, { recursive: true });
  await wb.xlsx.writeFile(path);
  console.log(`wrote ${path.replace(ROOT + "/", "")}`);
}

let failed = false;
for (const spec of IMPORT_SPECS) {
  try {
    await writeTemplate(spec);
  } catch (e) {
    failed = true;
    console.error(`ERROR ${spec.id}: ${e.message ?? e}`);
  }
}
process.exit(failed ? 1 : 0);
