/**
 * Smoke test: reseller dashboard, vendor attribution, payouts, and customer
 * booking cancellation.
 *
 * Covered:
 *   - reseller submits a part listing (pending); mechanic is refused (403),
 *     anonymous is refused (401)
 *   - ops publishes it → equipment record carries providerId + stock
 *   - reseller edits price/stock → storefront record syncs
 *   - buyer orders that item → OrderItem snapshots providerId
 *   - ops completes the order → payout line created (12%, T+2 business days)
 *   - reseller sees the order line + payout statement; ops cannot approve
 *     payouts (403), admin approves + marks paid (idempotent)
 *   - reseller unpublishes + deletes the listing (equipment cleaned up)
 *   - customer cancels their own pending booking; others get 404; re-cancel 409
 *   - account overview exposes `reseller` (null for a plain buyer)
 *
 * Usage:
 *   npm run build && npm run start -- -p 3011 && npm run seed:test-accounts
 *   node scripts/smoke-reseller.mjs
 */
const BASE = process.env.SMOKE_BASE ?? "http://localhost:3011";
const PASSWORD = "IgniteTest2026!";
const COMMISSION_PCT = Number(process.env.EQUIPMENT_COMMISSION_PCT ?? 12);

const results = [];
let failed = 0;

function check(name, ok, detail = "") {
  results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed += 1;
}

function cookieFrom(res) {
  if (!res.ok) return "";
  const list = res.headers.getSetCookie?.() ?? [res.headers.get("set-cookie") ?? ""];
  return list.map((c) => c.split(";")[0].trim()).filter(Boolean).join("; ");
}

async function login(path, email) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  return cookieFrom(res);
}

async function call(method, path, cookie = "", body) {
  const res = await fetch(`${BASE}${path}`, {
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

function addBusinessDays(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  let added = 0;
  while (added < days) {
    date.setUTCDate(date.getUTCDate() + 1);
    const dow = date.getUTCDay();
    if (dow !== 0 && dow !== 6) added += 1;
  }
  return date.toISOString().slice(0, 10);
}

function isoPlusDays(n) {
  return new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
}

const reseller = await login("/api/partner/login", "reseller@test.igniterv.co.ug");
check("reseller login", reseller.length > 0);
const mechanic = await login("/api/partner/login", "mechanic@test.igniterv.co.ug");
check("mechanic login", mechanic.length > 0);
const buyer = await login("/api/auth/customer/login", "buyer@test.igniterv.co.ug");
check("buyer login", buyer.length > 0);
const renter = await login("/api/auth/customer/login", "renter@test.igniterv.co.ug");
check("renter login", renter.length > 0);
const ops = await login("/api/auth/login", "ops@test.igniterv.co.ug");
check("ops login", ops.length > 0);
const admin = await login("/api/auth/login", "admin@test.igniterv.co.ug");
check("admin login", admin.length > 0);
if (!reseller || !mechanic || !buyer || !renter || !ops || !admin) {
  console.log(results.join("\n"));
  process.exit(1);
}

const account = await call("GET", "/api/partner/account", reseller);
const providerId = account.json?.provider?.id;
check("reseller account readable", account.status === 200 && Boolean(providerId));

// ── 1. Reseller listings: create + guards ───────────────────────────────────
const anon = await call("GET", "/api/partner/listings");
check("anonymous listings → 401", anon.status === 401, String(anon.status));
const wrongKind = await call("GET", "/api/partner/listings", mechanic);
check("mechanic cannot use reseller listings (403)", wrongKind.status === 403, String(wrongKind.status));

const created = await call("POST", "/api/partner/listings", reseller, {
  name: "Smoke Reseller Oil Filter",
  category: "engine-parts",
  condition: "new",
  priceValue: 500000,
  stock: 3,
  brand: "Smoke",
  vehicleMake: "Toyota",
  description: "smoke:reseller listing",
});
const listing = created.json?.request ?? null;
check(
  "reseller submits listing (201, pending, attributed)",
  created.status === 201 &&
    listing?.status === "pending" &&
    listing?.providerId === providerId &&
    listing?.stock === 3,
  JSON.stringify({ status: created.status, state: listing?.status, providerId: listing?.providerId }),
);
if (!listing) {
  console.log(results.join("\n"));
  process.exit(1);
}

const mine = await call("GET", "/api/partner/listings", reseller);
check(
  "reseller lists own listings",
  mine.status === 200 && (mine.json ?? []).some((r) => r.id === listing.id),
);

// ── 2. Ops publishes → equipment carries providerId + stock ────────────────
const published = await call("PATCH", "/api/dashboard/sell-requests", ops, {
  id: listing.id,
  action: "publish",
});
const publishedId = published.json?.publishedId;
check("ops publishes reseller listing", published.status === 200 && Boolean(publishedId), publishedId);

const equipment = await call("GET", "/api/equipment");
const liveItem = (equipment.json ?? []).find((e) => e.id === publishedId);
check(
  "storefront item carries providerId + stock",
  liveItem?.providerId === providerId && liveItem?.stock === 3 && liveItem?.priceValue === 500000,
  JSON.stringify({ providerId: liveItem?.providerId, stock: liveItem?.stock, price: liveItem?.priceValue }),
);

// ── 3. Reseller edits price/stock → live record syncs ──────────────────────
const edited = await call("PATCH", "/api/partner/listings", reseller, {
  id: listing.id,
  action: "update",
  priceValue: 525000,
  stock: 5,
});
const equipment2 = await call("GET", "/api/equipment");
const liveItem2 = (equipment2.json ?? []).find((e) => e.id === publishedId);
check(
  "reseller price/stock edit syncs to storefront",
  edited.status === 200 &&
    liveItem2?.priceValue === 525000 &&
    liveItem2?.stock === 5,
  JSON.stringify({ status: edited.status, price: liveItem2?.priceValue, stock: liveItem2?.stock }),
);
const unknownEdit = await call("PATCH", "/api/partner/listings", reseller, {
  id: "no-such-listing",
  action: "delete",
});
check("unknown listing → 404", unknownEdit.status === 404, String(unknownEdit.status));

// ── 4. Buyer orders the reseller item → providerId snapshotted ─────────────
const ordered = await call("POST", "/api/orders", buyer, {
  items: [{ listingId: publishedId, quantity: 1 }],
  fulfilment: "pickup",
  phone: "+256700000001",
  notes: "smoke:reseller order",
});
const order = ordered.json?.order ?? null;
check(
  "order item snapshots providerId",
  ordered.status === 201 && order?.items?.[0]?.providerId === providerId,
  JSON.stringify({ status: ordered.status, providerId: order?.items?.[0]?.providerId }),
);
if (!order) {
  console.log(results.join("\n"));
  process.exit(1);
}

// ── 5. Complete order → payout line (12%, T+2 business days) ───────────────
const completed = await call("PATCH", "/api/dashboard/orders", ops, {
  id: order.id,
  status: "completed",
});
check("ops completes the order", completed.status === 200, String(completed.status));

const resellerOrders = await call("GET", "/api/partner/orders", reseller);
const myLine = (resellerOrders.json ?? []).find((l) => l.orderId === order.id);
check(
  "reseller sees their order line",
  resellerOrders.status === 200 &&
    myLine?.item?.name === "Smoke Reseller Oil Filter" &&
    myLine?.item?.lineTotal === 525000,
  JSON.stringify(myLine?.item ?? null),
);

const ledger = await call("GET", "/api/dashboard/payouts", admin);
const payout = (ledger.json?.payouts ?? []).find(
  (p) => p.orderId === order.id && p.providerId === providerId,
);
const expectedCommission = Math.round((525000 * COMMISSION_PCT) / 100);
const expectedDue = addBusinessDays(new Date().toISOString().slice(0, 10), 2);
check(
  "completed order creates the payout line (gross / commission / net / due T+2)",
  Boolean(payout) &&
    payout.gross === 525000 &&
    payout.commissionPct === COMMISSION_PCT &&
    payout.commission === expectedCommission &&
    payout.net === 525000 - expectedCommission &&
    payout.dueDate === expectedDue &&
    payout.status === "pending",
  JSON.stringify({
    payout: payout
      ? { gross: payout.gross, commission: payout.commission, net: payout.net, due: payout.dueDate, status: payout.status }
      : null,
    expectedDue,
  }),
);

const statements = await call("GET", "/api/partner/payouts", reseller);
check(
  "reseller sees the payout statement",
  statements.status === 200 && (statements.json ?? []).some((p) => p.id === payout?.id),
);

const opsApprove = await call("PATCH", "/api/dashboard/payouts", ops, {
  id: payout.id,
  action: "approve",
});
check("ops cannot approve payouts (admin only, 403)", opsApprove.status === 403, String(opsApprove.status));

const approved = await call("PATCH", "/api/dashboard/payouts", admin, {
  id: payout.id,
  action: "approve",
});
check("admin approves payout", approved.status === 200 && approved.json?.status === "approved", String(approved.json?.status));
const paid = await call("PATCH", "/api/dashboard/payouts", admin, {
  id: payout.id,
  action: "mark_paid",
});
check("admin marks payout paid", paid.status === 200 && paid.json?.status === "paid" && Boolean(paid.json?.paidAt));
const paidAgain = await call("PATCH", "/api/dashboard/payouts", admin, {
  id: payout.id,
  action: "mark_paid",
});
check("mark-paid is idempotent", paidAgain.status === 200 && paidAgain.json?.paidAt === paid.json?.paidAt);

// ── 6. Reseller unpublish + delete cleans up the storefront ────────────────
const unpub = await call("PATCH", "/api/partner/listings", reseller, {
  id: listing.id,
  action: "unpublish",
});
const equipment3 = await call("GET", "/api/equipment");
const offlineItem = (equipment3.json ?? []).find((e) => e.id === publishedId);
check(
  "reseller unpublish takes the storefront item offline",
  unpub.status === 200 && offlineItem?.available === false,
  JSON.stringify({ status: unpub.status, available: offlineItem?.available }),
);
const del = await call("PATCH", "/api/partner/listings", reseller, {
  id: listing.id,
  action: "delete",
});
const equipment4 = await call("GET", "/api/equipment");
check(
  "reseller delete removes request + storefront item",
  del.status === 200 && !(equipment4.json ?? []).some((e) => e.id === publishedId),
);

// ── 7. Customer cancels their own booking; others cannot ───────────────────
const cars = await call("GET", "/api/cars");
const rentable = (cars.json ?? []).find(
  (c) =>
    c.available !== false &&
    (c.listingMode === "rent" || c.listingMode === "sale_and_rent") &&
    c.dailyRate > 0,
);
check("rentable car available", Boolean(rentable));

async function createBooking(startOffset) {
  const res = await call("POST", "/api/bookings", renter, {
    kind: "car_rental",
    itemId: rentable.id,
    customerName: "Test Renter",
    phone: "+256700100002",
    email: "renter@test.igniterv.co.ug",
    startDate: isoPlusDays(startOffset),
    endDate: isoPlusDays(startOffset + 2),
  });
  return res.json?.booking ?? null;
}

const booking1 = await createBooking(60);
check("renter booking created", Boolean(booking1?.id));
if (booking1) {
  const cancelled = await call("POST", `/api/bookings/${booking1.id}`, renter);
  check(
    "renter cancels own booking",
    cancelled.status === 200 && cancelled.json?.booking?.status === "cancelled",
    JSON.stringify({ status: cancelled.status, state: cancelled.json?.booking?.status }),
  );
  const cancelAgain = await call("POST", `/api/bookings/${booking1.id}`, renter);
  check("re-cancel refused (409)", cancelAgain.status === 409, String(cancelAgain.status));
}

const booking2 = await createBooking(70);
if (booking2) {
  const stranger = await call("POST", `/api/bookings/${booking2.id}`, buyer);
  check("another customer cannot cancel it (404)", stranger.status === 404, String(stranger.status));
  await call("POST", `/api/bookings/${booking2.id}`, renter);
}

// ── 8. Account overview: reseller link surfaced only when present ──────────
const buyerOverview = await call("GET", "/api/account/overview", buyer);
check(
  "plain buyer overview has reseller = null",
  buyerOverview.status === 200 && buyerOverview.json?.reseller === null,
  JSON.stringify(buyerOverview.json?.reseller),
);

results.push("NOTE  smoke left one completed order + paid payout for the reseller");

console.log(results.join("\n"));
console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);


