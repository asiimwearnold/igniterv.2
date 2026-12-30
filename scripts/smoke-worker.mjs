#!/usr/bin/env node
/**
 * Smoke test: the worker endpoint and the M2 sweeps (phase M2, finding V2-20).
 *
 * Covered (with WORKER_SECRET set on the server and the smoke):
 *   - the route refuses a call without the secret
 *   - GET lists the registry: the four M2 jobs enabled, later-phase jobs off
 *   - an unknown job name is rejected (400)
 *   - expire:bookings: an aged pending hold is cancelled, its payment expires,
 *     the customer gets a booking.cancelled update, a second run does nothing
 *   - expire:payments: an aged pending payment expires through the same path
 *     the webhook uses; a second run does nothing
 *   - payouts:due: a payout whose due date arrived raises one ops notification
 *     and is never flagged twice
 *   - sla:escalate: a new ticket past its first-contact SLA escalates to admin
 *
 * The fixtures are aged on disk (`data/*.json`), which is how CI runs (filesystem
 * backend). When DATABASE_URL is set those two sections are skipped with a NOTE.
 *
 * Usage:
 *   WORKER_SECRET=... npm run start -- -p 3011     # same secret in the shell
 *   WORKER_SECRET=... node scripts/smoke-worker.mjs
 */
import fs from "node:fs";
import path from "node:path";

const BASE = (process.env.SMOKE_BASE ?? "http://localhost:3011").replace(/\/$/, "");
const SECRET = process.env.WORKER_SECRET ?? "";
const PASSWORD = "IgniteTest2026!";
const DATA = path.resolve(process.cwd(), "data");
const FS_BACKEND = !process.env.DATABASE_URL;

const results = [];
let failed = 0;

function check(name, ok, detail = "") {
  results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` - ${detail}` : ""}`);
  if (!ok) failed += 1;
}

function cookieFrom(res) {
  if (!res.ok) return "";
  const list = res.headers.getSetCookie?.() ?? [res.headers.get("set-cookie") ?? ""];
  return list.map((c) => c.split(";")[0].trim()).filter(Boolean).join("; ");
}

async function loginStaff(email) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  return cookieFrom(res);
}

async function loginCustomer(email) {
  const res = await fetch(`${BASE}/api/auth/customer/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  return cookieFrom(res);
}

async function call(method, urlPath, cookie = "", body) {
  const res = await fetch(`${BASE}${urlPath}`, {
    method,
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* non-JSON */
  }
  return { status: res.status, json, text };
}

/** Call the worker with the secret header. */
async function worker(method, body) {
  const res = await fetch(`${BASE}/api/worker/run`, {
    method,
    headers: {
      "x-worker-secret": SECRET,
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

function isoPlusDays(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Rewrite one record in a data/*.json store (filesystem backend only). */
function patchStore(file, listKey, id, patch) {
  const full = path.join(DATA, file);
  const raw = JSON.parse(fs.readFileSync(full, "utf8"));
  const list = raw[listKey] ?? [];
  const idx = list.findIndex((row) => row.id === id);
  if (idx === -1) return false;
  list[idx] = { ...list[idx], ...patch };
  raw[listKey] = list;
  fs.writeFileSync(full, JSON.stringify(raw, null, 2));
  return true;
}

const ops = await loginStaff("ops@test.igniterv.co.ug");
const admin = await loginStaff("admin@test.igniterv.co.ug");
check("ops and admin log in", Boolean(ops && admin));
if (!ops || !admin) {
  console.log(results.join("\n"));
  process.exit(1);
}

// ── 0. The route stays closed without the secret ─────────────────────────────
const anon = await call("POST", "/api/worker/run", "", {});
check("worker refuses a call without the secret", anon.status === 403 || anon.status === 404, String(anon.status));

if (!SECRET) {
  results.push("NOTE  WORKER_SECRET is not set: the job assertions were skipped.");
  console.log(results.join("\n"));
  process.exit(failed === 0 ? 0 : 1);
}
if (!FS_BACKEND) {
  results.push("NOTE  DATABASE_URL is set: the timed fixtures were skipped (filesystem backend only).");
}

// ── 1. Registry ──────────────────────────────────────────────────────────────
const list = await worker("GET");
const jobs = list.json?.jobs ?? [];
const enabled = jobs.filter((j) => j.enabled).map((j) => j.name).sort();
check("worker lists the registry with the secret", list.status === 200 && jobs.length > 0, String(list.status));
check(
  "the four M2 jobs are enabled",
  ["expire:bookings", "expire:payments", "payouts:due", "sla:escalate"].every((n) => enabled.includes(n)),
  enabled.join(", "),
);
check(
  "later-phase jobs stay disabled",
  ["expire:reservations", "alerts:saved-search", "outbox:drain"].every((n) => !enabled.includes(n)),
);
const bad = await worker("POST", { job: "nope:nope" });
check("unknown job name → 400", bad.status === 400, String(bad.status));

// ── 2. expire:bookings ───────────────────────────────────────────────────────
const renter = await loginCustomer("renter@test.igniterv.co.ug");
const cars = await call("GET", "/api/cars");
const rentable = (Array.isArray(cars.json) ? cars.json : []).find(
  (c) =>
    c.available !== false &&
    (c.listingMode === "rent" || c.listingMode === "sale_and_rent") &&
    typeof c.dailyRate === "number",
);
check("rentable car found", Boolean(rentable), rentable?.name);

if (rentable && renter) {
  const offset = 200 + Math.floor(Math.random() * 1200);
  const booked = await call("POST", "/api/bookings", renter, {
    kind: "car_rental",
    itemId: rentable.id,
    customerName: "Test Renter",
    phone: "+256700100002",
    email: "renter@test.igniterv.co.ug",
    startDate: isoPlusDays(offset),
    endDate: isoPlusDays(offset + 2),
  });
  const booking = booked.json?.booking ?? null;
  const bookingPayment = booked.json?.payment ?? null;
  check("pending booking created for the fixture", booked.status === 201 && Boolean(booking), String(booked.status));

  if (booking) {
    if (FS_BACKEND) {
      const aged = patchStore("bookings.json", "bookings", booking.id, {
        createdAt: new Date(Date.now() - 24 * 3_600_000).toISOString(),
      });
      check("hold aged past the 12h window on disk", aged);
    }

    const run = await worker("POST", { job: "expire:bookings" });
    const first = run.json?.ran?.[0];
    check(
      "expire:bookings cancels the aged hold",
      run.status === 200 && (first?.processed ?? 0) >= 1,
      JSON.stringify(first ?? run.json),
    );

    const dash = await call("GET", "/api/dashboard/bookings", ops);
    const after = (dash.json ?? []).find((b) => b.id === booking.id);
    check("the booking is now cancelled", after?.status === "cancelled", String(after?.status));

    const overview = await call("GET", "/api/account/overview", renter);
    const noted = (overview.json?.notifications ?? []).find(
      (n) => n.kind === "booking.cancelled" && n.body.includes("payment window"),
    );
    check("the customer is told why the hold ended", Boolean(noted), noted?.body);

    if (bookingPayment?.id) {
      const pay = await call("GET", `/api/payments/${bookingPayment.id}`, renter);
      check("the pending payment expired with the hold", pay.json?.status === "expired", String(pay.json?.status));
    }

    const again = await worker("POST", { job: "expire:bookings" });
    check(
      "a second expire:bookings run does nothing",
      (again.json?.ran?.[0]?.processed ?? 0) === 0,
      String(again.json?.ran?.[0]?.processed),
    );
  }
}

// ── 3. expire:payments ───────────────────────────────────────────────────────
const buyer = await loginCustomer("buyer@test.igniterv.co.ug");
const equipment = await call("GET", "/api/equipment");
const plainItem = (Array.isArray(equipment.json) ? equipment.json : []).find(
  (e) => e.available !== false && !e.providerId && (typeof e.stock !== "number" || e.stock > 0),
);
check("ignite-stock equipment item found", Boolean(plainItem), plainItem?.name);

if (buyer && plainItem) {
  const placed = await call("POST", "/api/orders", buyer, {
    items: [{ listingId: plainItem.id, quantity: 1 }],
    fulfilment: "pickup",
    phone: "+256700000001",
    notes: "smoke:worker",
  });
  const payment = placed.json?.payment ?? null;
  check("pending payment created for the fixture", Boolean(payment?.id), String(placed.status));

  if (payment?.id) {
    if (FS_BACKEND) {
      const aged = patchStore("payments.json", "payments", payment.id, {
        createdAt: new Date(Date.now() - 48 * 3_600_000).toISOString(),
      });
      check("payment aged past the 24h window on disk", aged);
    }

    const run = await worker("POST", { job: "expire:payments" });
    check(
      "expire:payments expires the aged payment",
      run.status === 200 && (run.json?.ran?.[0]?.processed ?? 0) >= 1,
      JSON.stringify(run.json?.ran?.[0] ?? run.json),
    );

    const after = await call("GET", `/api/payments/${payment.id}`, buyer);
    check("the payment is now expired", after.json?.status === "expired", String(after.json?.status));

    const again = await worker("POST", { job: "expire:payments" });
    check(
      "a second expire:payments run does nothing",
      (again.json?.ran?.[0]?.processed ?? 0) === 0,
      String(again.json?.ran?.[0]?.processed),
    );
  }
}

// ── 4. payouts:due ───────────────────────────────────────────────────────────
// A payout row due yesterday, written straight to the store: the real creation
// path (completed reseller order) is covered by smoke:reseller.
if (FS_BACKEND) {
  const payoutId = `smoke-payout-${Date.now()}`;
  const payoutsFile = path.join(DATA, "payouts.json");
  let raw = { payouts: [] };
  try {
    raw = JSON.parse(fs.readFileSync(payoutsFile, "utf8"));
  } catch {
    /* first payout file */
  }
  const stamp = new Date().toISOString();
  raw.payouts = [
    ...(raw.payouts ?? []),
    {
      id: payoutId,
      ref: "PO-SMK001",
      providerId: "test-prov-reseller",
      providerName: "Test Auto Parts & Gear",
      orderId: "smoke-order",
      orderRef: "SMOKE",
      description: "smoke:worker payout fixture",
      gross: 100000,
      commissionPct: 12,
      commission: 12000,
      net: 88000,
      dueDate: isoPlusDays(-1),
      status: "pending",
      createdAt: stamp,
      updatedAt: stamp,
    },
  ];
  fs.writeFileSync(payoutsFile, JSON.stringify(raw, null, 2));

  const run = await worker("POST", { job: "payouts:due" });
  check(
    "payouts:due flags a payout whose due date passed",
    run.status === 200 && (run.json?.ran?.[0]?.processed ?? 0) >= 1,
    JSON.stringify(run.json?.ran?.[0] ?? run.json),
  );

  const bell = await call("GET", "/api/dashboard/notifications", ops);
  const flagged = (bell.json?.notifications ?? []).find(
    (n) => n.title === "Payout due" && n.entityId === payoutId,
  );
  check("ops gets one payout-due notification", Boolean(flagged), flagged?.body);

  const again = await worker("POST", { job: "payouts:due" });
  check(
    "the payout is not flagged twice",
    (again.json?.ran?.[0]?.processed ?? 0) === 0,
    String(again.json?.ran?.[0]?.processed),
  );

  // Remove the fixture so it never shows up as a live pending payout.
  try {
    const after = JSON.parse(fs.readFileSync(payoutsFile, "utf8"));
    after.payouts = (after.payouts ?? []).filter((p) => p.id !== payoutId);
    fs.writeFileSync(payoutsFile, JSON.stringify(after, null, 2));
  } catch {
    /* cleanup is best effort */
  }
} else {
  results.push("NOTE  the payouts:due fixture needs the filesystem backend: skipped.");
}

// ── 5. sla:escalate ──────────────────────────────────────────────────────────
// A unique name per run so repeat runs never age (or match) an older fixture.
const fixtureName = `Smoke Worker SLA ${Date.now()}`;
const submitted = await call("POST", "/api/submissions", "", {
  type: "lead",
  name: fixtureName,
  phone: "+256700000321",
  message: "smoke:worker sla fixture",
});
check("ticket created for the SLA fixture", submitted.status === 200 || submitted.status === 201, String(submitted.status));

if (FS_BACKEND) {
  let agedId = null;
  try {
    const full = path.join(DATA, "store.json");
    const raw = JSON.parse(fs.readFileSync(full, "utf8"));
    const list = raw.submissions ?? [];
    const idx = list.findIndex((s) => s.name === fixtureName && s.status === "new");
    if (idx !== -1) {
      agedId = list[idx].id;
      list[idx] = { ...list[idx], createdAt: new Date(Date.now() - 6 * 3_600_000).toISOString() };
      raw.submissions = list;
      fs.writeFileSync(full, JSON.stringify(raw, null, 2));
    }
  } catch (err) {
    results.push(`NOTE  could not age the SLA fixture: ${err instanceof Error ? err.message : err}`);
  }
  check("ticket aged past the 4h sales SLA on disk", Boolean(agedId));

  const run = await worker("POST", { job: "sla:escalate" });
  check(
    "sla:escalate escalates the aged ticket",
    run.status === 200 && (run.json?.ran?.[0]?.processed ?? 0) >= 1,
    JSON.stringify(run.json?.ran?.[0] ?? run.json),
  );

  const bell = await call("GET", "/api/dashboard/notifications", admin);
  const picked = (bell.json?.notifications ?? []).find(
    (n) => n.title === "Ticket past SLA" && n.entityId === agedId,
  );
  check("admin is alerted about the overdue ticket", Boolean(picked), picked?.body);

  const again = await worker("POST", { job: "sla:escalate" });
  check(
    "the ticket is not escalated twice",
    (again.json?.ran?.[0]?.processed ?? 0) === 0,
    String(again.json?.ran?.[0]?.processed),
  );

  // Drop the fixture ticket so repeat runs do not pile up in the Leads queue.
  try {
    const full = path.join(DATA, "store.json");
    const raw = JSON.parse(fs.readFileSync(full, "utf8"));
    raw.submissions = (raw.submissions ?? []).filter((s) => s.name !== fixtureName);
    fs.writeFileSync(full, JSON.stringify(raw, null, 2));
  } catch {
    /* cleanup is best effort */
  }
}

for (const line of results) console.log(line);
console.log(
  failed === 0
    ? `\nAll ${results.length} worker checks passed.`
    : `\n${failed} of ${results.length} worker checks failed.`,
);
process.exit(failed === 0 ? 0 : 1);
