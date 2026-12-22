/**
 * Smoke test: stock reservation on orders + rental booking payments.
 *
 * Covered:
 *   - ordering the full stock decrements stock to 0 and takes the item offline
 *   - a second order for a sold-out item → 409
 *   - cancelling the order restores stock + availability and expires the pending
 *     payment (order.paymentStatus = expired)
 *   - partial stock: over-ordering is refused (409); cancel restores stock
 *   - a signed-in customer booking creates a payment (total + deposit), the
 *     booking mirrors paymentStatus (pending → paid → refunded)
 *   - a guest booking still gets a payment reference
 *
 * Usage:
 *   npm run build && npm run start -- -p 3011 && npm run seed:test-accounts
 *   node scripts/smoke-stock-bookings.mjs
 */
const BASE = process.env.SMOKE_BASE ?? "http://localhost:3011";
const PASSWORD = "IgniteTest2026!";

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

function isoPlusDays(n) {
  return new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
}

const buyer = await login("/api/auth/customer/login", "buyer@test.igniterv.co.ug");
const renter = await login("/api/auth/customer/login", "renter@test.igniterv.co.ug");
const ops = await login("/api/auth/login", "ops@test.igniterv.co.ug");
check("logins (buyer, renter, ops)", Boolean(buyer && renter && ops));
if (!buyer || !renter || !ops) {
  console.log(results.join("\n"));
  process.exit(1);
}

// ── 1. Stock reservation on orders ──────────────────────────────────────────
const equipment = await call("GET", "/api/equipment");
const item = (equipment.json ?? []).find(
  (e) =>
    e.available !== false &&
    typeof e.stock === "number" &&
    e.stock >= 1 &&
    e.stock <= 5,
);
check("equipment item with small stock available", Boolean(item), JSON.stringify(item ? { stock: item.stock } : null));
if (!item) {
  console.log(results.join("\n"));
  process.exit(1);
}
const originalStock = item.stock;

async function orderQty(qty) {
  return call("POST", "/api/orders", buyer, {
    items: [{ listingId: item.id, quantity: qty }],
    fulfilment: "pickup",
    phone: "+256700000001",
    notes: "smoke:stock",
  });
}
async function stockOf() {
  const res = await call("GET", "/api/equipment");
  return (res.json ?? []).find((e) => e.id === item.id) ?? null;
}

// Order the entire stock → sold out.
const full = await orderQty(originalStock);
check("order for the full stock succeeds (201)", full.status === 201, String(full.status));
const soldOut = await stockOf();
check(
  "stock hits 0 and the item goes offline",
  soldOut?.stock === 0 && soldOut?.available === false,
  JSON.stringify({ stock: soldOut?.stock, available: soldOut?.available }),
);

const tooMany = await orderQty(1);
check("ordering a sold-out item is refused (409)", tooMany.status === 409, String(tooMany.status));

const fullOrderId = full.json?.order?.id;
const fullPaymentId = full.json?.payment?.id;
const cancelled = await call("PATCH", "/api/dashboard/orders", ops, {
  id: fullOrderId,
  status: "cancelled",
});
const restored = await stockOf();
check(
  "cancel restores stock + availability",
  cancelled.status === 200 && restored?.stock === originalStock && restored?.available === true,
  JSON.stringify({ status: cancelled.status, stock: restored?.stock, available: restored?.available }),
);
check(
  "cancel expires the pending payment (order.paymentStatus → expired)",
  cancelled.json?.paymentStatus === "expired",
  JSON.stringify({ orderPaymentStatus: cancelled.json?.paymentStatus }),
);
if (fullPaymentId) {
  const paymentAfter = await call("GET", `/api/payments/${fullPaymentId}`, buyer);
  check(
    "payment record is expired after cancel",
    paymentAfter.json?.status === "expired",
    String(paymentAfter.json?.status),
  );
}

// Partial stock: over-ordering refused, cancel restores.
const one = await orderQty(1);
const afterOne = await stockOf();
check(
  "partial order decrements stock by 1",
  one.status === 201 && afterOne?.stock === originalStock - 1,
  JSON.stringify({ status: one.status, stock: afterOne?.stock }),
);
const over = await orderQty(originalStock);
check("over-ordering remaining stock is refused (409)", over.status === 409, `${over.status} ${over.json?.error ?? ""}`);
const cancelOne = await call("PATCH", "/api/dashboard/orders", ops, {
  id: one.json?.order?.id,
  status: "cancelled",
});
const afterCancel = await stockOf();
check(
  "cancelling the partial order restores stock",
  cancelOne.status === 200 && afterCancel?.stock === originalStock,
  JSON.stringify({ status: cancelOne.status, stock: afterCancel?.stock }),
);

// ── 2. Booking payments (total + deposit) ───────────────────────────────────
const cars = await call("GET", "/api/cars");
const rentable = (cars.json ?? []).find(
  (c) =>
    c.available !== false &&
    (c.listingMode === "rent" || c.listingMode === "sale_and_rent") &&
    c.dailyRate > 0,
);
check("rentable car available", Boolean(rentable));
if (!rentable) {
  console.log(results.join("\n"));
  process.exit(1);
}

const bookingRes = await call("POST", "/api/bookings", renter, {
  kind: "car_rental",
  itemId: rentable.id,
  customerName: "Test Renter",
  phone: "+256700100002",
  email: "renter@test.igniterv.co.ug",
  startDate: isoPlusDays(80),
  endDate: isoPlusDays(82),
});
const booking = bookingRes.json?.booking ?? null;
const bookingPayment = bookingRes.json?.payment ?? null;
check(
  "customer booking creates a pending payment (total + deposit)",
  bookingRes.status === 201 &&
    booking?.paymentStatus === "pending" &&
    bookingPayment?.entityType === "booking" &&
    /^PAY-[A-Z0-9]{6}$/.test(bookingPayment?.ref ?? "") &&
    bookingPayment?.status === "pending" &&
    bookingPayment?.amount === booking?.total + booking?.deposit,
  JSON.stringify({
    status: bookingRes.status,
    bookingPaymentStatus: booking?.paymentStatus,
    amount: bookingPayment?.amount,
    expected: booking ? booking.total + booking.deposit : null,
  }),
);

const overview1 = await call("GET", "/api/account/overview", renter);
const overviewBooking1 = (overview1.json?.bookings ?? []).find((b) => b.id === booking?.id);
check(
  "account overview shows the booking + its payment",
  overviewBooking1?.paymentStatus === "pending" &&
    (overview1.json?.payments ?? []).some(
      (p) => p.id === bookingPayment?.id && p.entityType === "booking",
    ),
);

const markPaid = await call("PATCH", "/api/dashboard/payments", ops, {
  id: bookingPayment?.id,
  action: "mark_paid",
});
const overview2 = await call("GET", "/api/account/overview", renter);
const overviewBooking2 = (overview2.json?.bookings ?? []).find((b) => b.id === booking?.id);
check(
  "marking the booking payment paid mirrors paid onto the booking",
  markPaid.status === 200 &&
    markPaid.json?.status === "paid" &&
    overviewBooking2?.paymentStatus === "paid",
  JSON.stringify({ status: markPaid.status, bookingPaymentStatus: overviewBooking2?.paymentStatus }),
);

const cancelBooking = await call("POST", `/api/bookings/${booking?.id}`, renter);
const overview3 = await call("GET", "/api/account/overview", renter);
const overviewBooking3 = (overview3.json?.bookings ?? []).find((b) => b.id === booking?.id);
const paymentAfterCancel = bookingPayment?.id
  ? await call("GET", `/api/payments/${bookingPayment.id}`, renter)
  : null;
check(
  "cancelling a paid booking auto-refunds the payment + mirrors refunded",
  cancelBooking.status === 200 &&
    cancelBooking.json?.booking?.status === "cancelled" &&
    cancelBooking.json?.refund === "refunded" &&
    paymentAfterCancel?.json?.status === "refunded" &&
    overviewBooking3?.paymentStatus === "refunded",
  JSON.stringify({
    status: cancelBooking.status,
    refund: cancelBooking.json?.refund,
    payment: paymentAfterCancel?.json?.status,
    bookingPaymentStatus: overviewBooking3?.paymentStatus,
  }),
);

// ── 3. Guest booking still gets a payment reference ─────────────────────────
const guestRes = await call("POST", "/api/bookings", "", {
  kind: "car_rental",
  itemId: rentable.id,
  customerName: "Guest Renter",
  phone: "+256700000099",
  email: "guest@example.com",
  startDate: isoPlusDays(90),
  endDate: isoPlusDays(92),
});
const guestBooking = guestRes.json?.booking ?? null;
const guestPayment = guestRes.json?.payment ?? null;
check(
  "guest booking creates a payment reference (total + deposit)",
  guestRes.status === 201 &&
    guestPayment?.entityType === "booking" &&
    guestPayment?.status === "pending" &&
    guestPayment?.amount === guestBooking?.total + guestBooking?.deposit,
  JSON.stringify({ status: guestRes.status, amount: guestPayment?.amount }),
);
if (guestBooking) {
  const cancelGuest = await call("PATCH", "/api/dashboard/bookings", ops, {
    id: guestBooking.id,
    status: "cancelled",
  });
  check("ops can cancel the guest booking for cleanup", cancelGuest.status === 200, String(cancelGuest.status));
  const afterCancelList = await call("GET", "/api/dashboard/payments", ops);
  const guestPay = (afterCancelList.json?.payments ?? []).find(
    (p) => p.entityType === "booking" && p.entityId === guestBooking.id,
  );
  check(
    "ops cancelling a booking expires its pending payment",
    guestPay?.status === "expired",
    String(guestPay?.status),
  );
}

results.push("NOTE  smoke cancelled its orders/bookings; expired/refunded payment records remain");

console.log(results.join("\n"));
console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);

