/**
 * Smoke test: status changes reach the customer (phase M1, finding V2-08).
 *
 * Covered:
 *   - buyer places an order; ops confirms it → the buyer's account gains an
 *     "order.confirmed" update and the unread count rises
 *   - confirming the same status again does not notify twice
 *   - ops marks it ready → "order.ready" appears
 *   - mark-all-read clears the unread count and stamps every row
 *   - anonymous and staff callers cannot read a customer's notifications
 *   - renter books a car; ops confirms → the renter gets "booking.confirmed",
 *     and that row does not appear in the buyer's list
 *
 * Usage:
 *   npm run build && npm run start -- -p 3011 && npm run seed:test-accounts
 *   node scripts/smoke-comms.mjs
 */
const BASE = process.env.SMOKE_BASE ?? "http://localhost:3011";
const PASSWORD = "IgniteTest2026!";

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

function isoPlusDays(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

async function notifications(cookie) {
  const res = await call("GET", "/api/account/overview", cookie);
  return {
    status: res.status,
    list: res.json?.notifications ?? [],
    unread: res.json?.notificationsUnread ?? 0,
  };
}

const buyer = await loginCustomer("buyer@test.igniterv.co.ug");
const renter = await loginCustomer("renter@test.igniterv.co.ug");
const ops = await loginStaff("ops@test.igniterv.co.ug");
check("buyer, renter and ops log in", Boolean(buyer && renter && ops));
if (!buyer || !renter || !ops) {
  console.log(results.join("\n"));
  process.exit(1);
}

// ── 1. Order → confirm → notification ───────────────────────────────────────
const equipment = await call("GET", "/api/equipment");
const item = (Array.isArray(equipment.json) ? equipment.json : []).find(
  (e) => e.available !== false && (typeof e.stock !== "number" || e.stock > 0),
);
check("equipment item in stock", Boolean(item), item?.name);

const placed = await call("POST", "/api/orders", buyer, {
  items: [{ listingId: item.id, quantity: 1 }],
  fulfilment: "pickup",
  phone: "+256700000001",
  notes: "smoke:comms",
});
const order = placed.json?.order ?? null;
check("order created", placed.status === 201 && Boolean(order), String(placed.status));
if (!order) {
  console.log(results.join("\n"));
  process.exit(1);
}

const before = await notifications(buyer);
check("baseline notifications readable", before.status === 200, String(before.status));

const confirm = await call("PATCH", "/api/dashboard/orders", ops, {
  id: order.id,
  status: "confirmed",
});
check("ops confirms the order", confirm.status === 200, String(confirm.status));

const afterConfirm = await notifications(buyer);
const confirmedRow = afterConfirm.list.find((n) => n.kind === "order.confirmed");
check("buyer gets an order.confirmed update", Boolean(confirmedRow), confirmedRow?.title);
check(
  "unread count rises by one",
  afterConfirm.unread === before.unread + 1,
  `${before.unread} -> ${afterConfirm.unread}`,
);
check(
  "the update links to the orders tab",
  confirmedRow?.href === "/account?tab=orders",
  confirmedRow?.href,
);

// Repeating the same status must not notify twice.
const repeat = await call("PATCH", "/api/dashboard/orders", ops, { id: order.id, status: "confirmed" });
const afterRepeat = await notifications(buyer);
check("re-sending the current status is a no-op (200)", repeat.status === 200, String(repeat.status));
check(
  "re-confirming does not add a second row",
  afterRepeat.list.length === afterConfirm.list.length,
  `${afterConfirm.list.length} -> ${afterRepeat.list.length}`,
);

// ── 2. Ready → second event ─────────────────────────────────────────────────
const ready = await call("PATCH", "/api/dashboard/orders", ops, {
  id: order.id,
  status: "ready",
});
check("ops marks the order ready", ready.status === 200, String(ready.status));
const afterReady = await notifications(buyer);
check(
  "buyer gets an order.ready update",
  afterReady.list.some((n) => n.kind === "order.ready"),
  afterReady.list[0]?.kind,
);

// The transition table (src/platform/transitions.ts) refuses a move backwards
// before anything is written: 409, no status change, no extra notification.
const backwards = await call("PATCH", "/api/dashboard/orders", ops, {
  id: order.id,
  status: "requested",
});
check(
  "an illegal status move is refused (409)",
  backwards.status === 409,
  `${backwards.status} ${backwards.json?.error ?? ""}`,
);
const ordersAfterRefusal = await call("GET", "/api/dashboard/orders", ops);
const orderAfterRefusal = (ordersAfterRefusal.json ?? []).find((o) => o.id === order.id);
const afterRefusal = await notifications(buyer);
check(
  "the refused move leaves the order ready and the inbox unchanged",
  orderAfterRefusal?.status === "ready" && afterRefusal.list.length === afterReady.list.length,
  JSON.stringify({ status: orderAfterRefusal?.status, rows: afterRefusal.list.length }),
);

// ── 3. Mark all read ────────────────────────────────────────────────────────
const read = await call("POST", "/api/account/notifications", buyer, {});
check(
  "mark-all-read clears the unread count",
  read.status === 200 && read.json?.unread === 0 && (read.json?.changed ?? 0) > 0,
  JSON.stringify({ status: read.status, unread: read.json?.unread, changed: read.json?.changed }),
);
const afterRead = await notifications(buyer);
check(
  "every row is stamped read",
  afterRead.unread === 0 && afterRead.list.every((n) => Boolean(n.readAt)),
);

// ── 4. Access control ───────────────────────────────────────────────────────
const anon = await call("GET", "/api/account/notifications");
check("anonymous notification read → 401", anon.status === 401, String(anon.status));
const staff = await call("GET", "/api/account/notifications", ops);
check("staff cookie on the customer route → 401", staff.status === 401, String(staff.status));

// ── 5. Booking → confirm → notification, isolated by customer ───────────────
const cars = await call("GET", "/api/cars");
const rentable = (Array.isArray(cars.json) ? cars.json : []).find(
  (c) =>
    c.available !== false &&
    (c.listingMode === "rent" || c.listingMode === "sale_and_rent") &&
    typeof c.dailyRate === "number",
);
check("rentable car found", Boolean(rentable), rentable?.name);

if (rentable) {
  // A random far-future window keeps repeat runs from colliding on the car.
  const offset = 140 + Math.floor(Math.random() * 1500);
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
  check("renter booking created", booked.status === 201 && Boolean(booking), String(booked.status));

  if (booking) {
    const confirmBooking = await call("PATCH", "/api/dashboard/bookings", ops, {
      id: booking.id,
      status: "confirmed",
    });
    check("ops confirms the booking", confirmBooking.status === 200, String(confirmBooking.status));

    const renterUpdates = await notifications(renter);
    check(
      "renter gets a booking.confirmed update",
      renterUpdates.list.some((n) => n.kind === "booking.confirmed"),
      renterUpdates.list[0]?.kind,
    );

    const buyerUpdates = await notifications(buyer);
    check(
      "the renter's row is not in the buyer's list",
      !buyerUpdates.list.some((n) => n.kind === "booking.confirmed"),
    );

    // Clean up: cancel the far-future test booking so the dates stay free.
    const cancelled = await call("POST", `/api/bookings/${booking.id}`, renter);
    check("test booking cancelled", cancelled.status === 200, String(cancelled.status));
  }
}

for (const line of results) console.log(line);
console.log(
  failed === 0
    ? `\nAll ${results.length} comms checks passed.`
    : `\n${failed} of ${results.length} comms checks failed.`,
);
process.exit(failed === 0 ? 0 : 1);
