/**
 * Smoke test: Excel imports (reseller inventory, fleet cars, host fleet,
 * equipment store). Builds workbooks in memory with exceljs, uploads them to
 * the four import endpoints and asserts the success/error paths.
 *
 * Usage:
 *   npm run build && npm run start -- -p 3011 && npm run seed:test-accounts
 *   node scripts/smoke-imports.mjs
 */
import ExcelJS from "exceljs";

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3011";
const PASSWORD = "IgniteTest2026!";
const STAMP = Date.now().toString(36);

const results = [];
let failed = 0;
function check(name, ok, detail = "") {
  results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` (${detail})` : ""}`);
  if (!ok) failed += 1;
}

async function login(path, email) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  if (!res.ok) return "";
  const list = res.headers.getSetCookie?.() ?? [res.headers.get("set-cookie") ?? ""];
  return list.map((c) => c.split(";")[0].trim()).filter(Boolean).join("; ");
}

async function workbook(headers, rows) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Data");
  ws.addRow(headers);
  for (const r of rows) ws.addRow(r);
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

async function upload(path, cookie, name, buffer) {
  const form = new FormData();
  form.append("file", new File([buffer], name));
  return fetch(`${BASE}${path}`, {
    method: "POST",
    headers: cookie ? { cookie } : undefined,
    body: form,
  });
}

const INVENTORY_HEADERS = ["Item name", "Category", "Condition", "Price (UGX)", "Stock"];
const CAR_HEADERS = [
  "Name", "Condition", "Category", "Specs (comma separated)", "Price (UGX)",
  "Available", "Inspected by", "Inspected at (YYYY-MM-DD)",
  "Check: Engine & oil", "Check: Transmission", "Check: Brakes & suspension",
  "Check: Tyres & alignment", "Check: Electrical & battery", "Check: Body & paint",
  "Check: Interior & AC", "Check: Documents & history",
];
const HOST_HEADERS = ["Owner name", "Phone", "Plan", "Car name", "Car category", "Expected daily rate (UGX)"];

const admin = await login("/api/auth/login", "admin@test.igniterv.co.ug");
const reseller = await login("/api/partner/login", "reseller@test.igniterv.co.ug");
check("admin sign-in", admin.length > 0);
check("reseller sign-in", reseller.length > 0);

// ── Rejects a non-xlsx filename ──────────────────────────────────────────
const wb = await workbook(INVENTORY_HEADERS, [["Smoke Import Light", "lighting", "new", "100000", "2"]]);
const wrongExt = await upload("/api/partner/listings/import", reseller, "items.csv", wb);
check("reseller import: .csv rejected (400)", wrongExt.status === 400, `${wrongExt.status}`);

// ── Rejects a missing required header ────────────────────────────────────
const badHeader = await workbook(["Wrong header"], [["value"]]);
const noHeader = await upload("/api/partner/listings/import", reseller, "items.xlsx", badHeader);
check("reseller import: missing required header (400)", noHeader.status === 400, `${noHeader.status}`);
// ── Reseller inventory: bad row then good row ────────────────────────────
const badRowWb = await workbook(INVENTORY_HEADERS, [["", "bogus", "new", "100000", "1"]]);
const badRow = await upload("/api/partner/listings/import", reseller, "bad.xlsx", badRowWb);
const badRowJson = await badRow.json().catch(() => ({}));
check(
  "reseller import: bad row rejected (400)",
  badRow.status === 400 && Array.isArray(badRowJson.errors) && badRowJson.errors.length > 0,
  `${badRow.status}`,
);

const goodInvWb = await workbook(INVENTORY_HEADERS, [
  [`Smoke Import Headlight ${STAMP}`, "lighting", "new", "120000", "3"],
]);
const goodInv = await upload("/api/partner/listings/import", reseller, "good.xlsx", goodInvWb);
const goodInvJson = await goodInv.json().catch(() => ({}));
check(
  "reseller import: good rows created (201)",
  goodInv.status === 201 && goodInvJson.created === 1,
  `${goodInv.status} created=${goodInvJson.created}`,
);
const listRes = await fetch(`${BASE}/api/partner/listings`, { headers: { cookie: reseller } });
const listJson = await listRes.json().catch(() => []);
check(
  "reseller import: listing visible in portal",
  Array.isArray(listJson) && listJson.some((r) => r.name === `Smoke Import Headlight ${STAMP}`),
);

// ── Fleet cars: inspection gate ──────────────────────────────────────────
const failingChecks = ["Fail", "Fail", "Fail", "Fail", "Fail", "Fail", "Fail", "Fail"];
const failingCarWb = await workbook(CAR_HEADERS, [
  ["Smoke Failing Car", "used", "suv", "2.0L, Auto", "50000000", "Yes", "Inspector", "2026-12-01", ...failingChecks],
]);
const failingCar = await upload("/api/dashboard/cars/import", admin, "cars.xlsx", failingCarWb);
const failingCarJson = await failingCar.json().catch(() => ({}));
check(
  "cars import: failing inspection rejected (400)",
  failingCar.status === 400 && Array.isArray(failingCarJson.errors),
  `${failingCar.status}`,
);

const passingChecks = ["Pass", "Pass", "Pass", "Pass", "Pass", "Pass", "Pass", "Pass"];
const goodCarWb = await workbook(CAR_HEADERS, [
  [`Smoke Import Car ${STAMP}`, "used", "suv", "2.0L, Auto", "45000000", "Yes", "Inspector", "2026-12-01", ...passingChecks],
]);
const goodCar = await upload("/api/dashboard/cars/import", admin, "cars.xlsx", goodCarWb);
const goodCarJson = await goodCar.json().catch(() => ({}));
check(
  "cars import: passing inspection created (201)",
  goodCar.status === 201 && goodCarJson.created === 1,
  `${goodCar.status} created=${goodCarJson.created}`,
);

// ── Host fleet ───────────────────────────────────────────────────────────
const hostWb = await workbook(HOST_HEADERS, [
  [`Smoke Host ${STAMP}`, "+256700000099", "fleet", `Smoke Fleet Car ${STAMP}`, "suv", "180000"],
]);
const hostRes = await upload("/api/dashboard/hosts/import", admin, "hosts.xlsx", hostWb);
const hostJson = await hostRes.json().catch(() => ({}));
check(
  "hosts import: created (201)",
  hostRes.status === 201 && hostJson.created === 1,
  `${hostRes.status} created=${hostJson.created}`,
);

// ── Equipment store (admin) ──────────────────────────────────────────────
const eqHeaders = [...INVENTORY_HEADERS, "Available"];
const eqWb = await workbook(eqHeaders, [
  [`Smoke Import Part ${STAMP}`, "tools", "new", "55000", "4", "Yes"],
]);
const eqRes = await upload("/api/dashboard/equipment/import", admin, "eq.xlsx", eqWb);
const eqJson = await eqRes.json().catch(() => ({}));
check(
  "equipment import: created (201)",
  eqRes.status === 201 && eqJson.created === 1,
  `${eqRes.status} created=${eqJson.created}`,
);

// Remove the imported part again: equipment-store suites later in CI assert the
// seeded catalogue exactly, so this fixture must not outlive the run.
const eqStoreRes = await fetch(`${BASE}/api/equipment`);
const eqStore = await eqStoreRes.json().catch(() => []);
const importedPart = (Array.isArray(eqStore) ? eqStore : []).find(
  (i) => i.name === `Smoke Import Part ${STAMP}`,
);
check("equipment import: part is in the store", Boolean(importedPart), importedPart?.id ?? "missing");
if (importedPart) {
  const delPart = await fetch(`${BASE}/api/dashboard/equipment?id=${encodeURIComponent(importedPart.id)}`, {
    method: "DELETE",
    headers: { cookie: admin },
  });
  check("equipment import: fixture cleaned up (200)", delPart.status === 200, `${delPart.status}`);
  const afterStore = await (await fetch(`${BASE}/api/equipment`)).json().catch(() => []);
  check(
    "equipment import: part gone from the store",
    !(Array.isArray(afterStore) ? afterStore : []).some((i) => i.id === importedPart.id),
  );
}

console.log(results.join("\n"));
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);

