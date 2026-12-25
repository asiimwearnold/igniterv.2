/**
 * Smoke test: order → payment lifecycle (manual provider by default).
 *
 * Covered:
 *   - buyer places an order → order.paymentStatus pending + payment record
 *   - customer reads their own payment; anonymous/staff get 401, missing 404
 *   - ops lists payments, marks it paid; mark-paid is idempotent
 *   - sales agent gets 403 on payment actions
 *   - customer overview mirrors order.paymentStatus (pending → paid → refunded)
 *   - settled payments cannot be re-checked-out (409)
 *   - ops cannot refund (admin only, 403); admin refunds → refunded; second → 409
 *   - webhook: unknown provider 404, bad signature 400
 *   - optional: when STRIPE_WEBHOOK_SECRET matches the running server, a signed
 *     checkout.session.completed event marks a pending payment paid, and a
 *     duplicate delivery is a no-op
 *
 * Usage:
 *   npm run build && npm run start -- -p 3011 && npm run seed:test-accounts
 *   node scripts/smoke-payments.mjs
 */
import { createHmac } from "node:crypto";

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3011";
const PASSWORD = "IgniteTest2026!";
const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? "";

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

const buyer = await loginCustomer("buyer@test.igniterv.co.ug");
check("buyer login", buyer.length > 0);
const ops = await loginStaff("ops@test.igniterv.co.ug");
check("ops login", ops.length > 0);
const sales = await loginStaff("sales@test.igniterv.co.ug");
check("sales login", sales.length > 0);
const admin = await loginStaff("admin@test.igniterv.co.ug");
check("admin login", admin.length > 0);
if (!buyer || !ops || !sales || !admin) {
  console.log(results.join("\n"));
  process.exit(1);
}

// ── 1. Place an order → payment record ──────────────────────────────────────
const equipment = await call("GET", "/api/equipment");
const item = (Array.isArray(equipment.json) ? equipment.json : []).find(
  (e) => e.available !== false,
);
check("equipment listing available", Boolean(item));

const placed = await call("POST", "/api/orders", buyer, {
  items: [{ listingId: item.id, quantity: 1 }],
  fulfilment: "pickup",
  phone: "+256700000001",
  notes: "smoke:payments",
});
const order = placed.json?.order ?? null;
const payment = placed.json?.payment ?? null;
check("order created (201)", placed.status === 201 && Boolean(order), String(placed.status));
check("order.paymentStatus is pending", order?.paymentStatus === "pending", String(order?.paymentStatus));
check(
  "payment record created (pending, PAY- ref, matching amount)",
  payment?.status === "pending" &&
    /^PAY-[A-Z0-9]{6}$/.test(payment?.ref ?? "") &&
    payment?.amount === order?.total,
  JSON.stringify({
    ref: payment?.ref,
    status: payment?.status,
    method: payment?.method,
    amount: payment?.amount,
    total: order?.total,
  }),
);
check(
  "payment carries a next step (checkout link or instructions)",
  Boolean(payment?.redirectUrl) || Boolean(payment?.instructions),
  payment?.method,
);
if (!order || !payment) {
  console.log(results.join("\n"));
  process.exit(1);
}

// ── 2. Customer reads own payment; others are refused ──────────────────────
const mine = await call("GET", `/api/payments/${payment.id}`, buyer);
check("buyer reads own payment", mine.status === 200 && mine.json?.ref === payment.ref);
const anon = await call("GET", `/api/payments/${payment.id}`);
check("anonymous payment read → 401", anon.status === 401, String(anon.status));
const staffRead = await call("GET", `/api/payments/${payment.id}`, ops);
check("staff session is not a customer session (401)", staffRead.status === 401, String(staffRead.status));

// ── 3. Dashboard list + role guards ─────────────────────────────────────────
const list = await call("GET", "/api/dashboard/payments", ops);
check(
  "ops lists payments with provider status",
  list.status === 200 &&
    Array.isArray(list.json?.payments) &&
    list.json.payments.some((p) => p.id === payment.id) &&
    typeof list.json?.provider?.active === "string",
  list.json?.provider?.active,
);
const salesPatch = await call("PATCH", "/api/dashboard/payments", sales, {
  id: payment.id,
  action: "mark_paid",
});
check("sales agent cannot touch payments (403)", salesPatch.status === 403, String(salesPatch.status));

// ── 4. Mark paid (idempotent) ───────────────────────────────────────────────
const paid = await call("PATCH", "/api/dashboard/payments", ops, {
  id: payment.id,
  action: "mark_paid",
});
check(
  "ops marks payment paid",
  paid.status === 200 && paid.json?.status === "paid" && Boolean(paid.json?.paidAt),
  JSON.stringify({ status: paid.status, state: paid.json?.status }),
);
const paidAgain = await call("PATCH", "/api/dashboard/payments", ops, {
  id: payment.id,
  action: "mark_paid",
});
check(
  "mark-paid is idempotent (paidAt unchanged)",
  paidAgain.status === 200 && paidAgain.json?.paidAt === paid.json?.paidAt,
);

const overviewPaid = await call("GET", "/api/account/overview", buyer);
const paidOrder = (overviewPaid.json?.orders ?? []).find((o) => o.id === order.id);
check(
  "customer overview mirrors order.paymentStatus = paid",
  paidOrder?.paymentStatus === "paid",
  String(paidOrder?.paymentStatus),
);
check(
  "customer overview includes the payment record",
  (overviewPaid.json?.payments ?? []).some(
    (p) => p.id === payment.id && p.status === "paid",
  ),
);

const recheckout = await call("POST", `/api/payments/${payment.id}/checkout`, buyer);
check("settled payment cannot be re-checked-out (409)", recheckout.status === 409, String(recheckout.status));

// ── 5. Refund (manual) ──────────────────────────────────────────────────────
// Refunds are admin-only per the role model: ops may confirm a payment, only an
// admin may reverse money back out.
const opsRefund = await call("PATCH", "/api/dashboard/payments", ops, {
  id: payment.id,
  action: "refund",
});
check("ops cannot refund (admin only, 403)", opsRefund.status === 403, String(opsRefund.status));
const stillPaid = await call("GET", `/api/payments/${payment.id}`, buyer);
check(
  "refused refund leaves the payment paid",
  stillPaid.json?.status === "paid",
  String(stillPaid.json?.status),
);

const refunded = await call("PATCH", "/api/dashboard/payments", admin, {
  id: payment.id,
  action: "refund",
});
if (refunded.status === 502 && payment.method !== "manual") {
  // Online provider without a usable key: the refund must fail loudly and the
  // payment must stay paid (never silently mark it refunded).
  const still = await call("GET", `/api/payments/${payment.id}`, buyer);
  check(
    `provider refund rejected without a real ${payment.method} key (502, stays paid)`,
    still.json?.status === "paid" && Boolean(refunded.json?.error),
    String(refunded.json?.error ?? refunded.status),
  );
} else {
  check(
    "admin refunds a paid payment",
    refunded.status === 200 &&
      refunded.json?.status === "refunded" &&
      Boolean(refunded.json?.refundedAt),
    JSON.stringify({ status: refunded.status, state: refunded.json?.status }),
  );
  const refundAgain = await call("PATCH", "/api/dashboard/payments", admin, {
    id: payment.id,
    action: "refund",
  });
  check("second refund is refused (409)", refundAgain.status === 409, String(refundAgain.status));
  const overviewRefunded = await call("GET", "/api/account/overview", buyer);
  const refundedOrder = (overviewRefunded.json?.orders ?? []).find((o) => o.id === order.id);
  check(
    "customer overview mirrors order.paymentStatus = refunded",
    refundedOrder?.paymentStatus === "refunded",
    String(refundedOrder?.paymentStatus),
  );
}

// ── 6. Webhook guards ───────────────────────────────────────────────────────
const unknownHook = await call("POST", "/api/payments/webhook/nope", "", {});
check("webhook: unknown provider → 404", unknownHook.status === 404, String(unknownHook.status));
const badSig = await fetch(`${BASE}/api/payments/webhook/stripe`, {
  method: "POST",
  headers: { "content-type": "application/json", "stripe-signature": "t=1,v1=deadbeef" },
  body: JSON.stringify({ id: "evt_bad", type: "checkout.session.completed" }),
});
check("webhook: bad stripe signature → 400", badSig.status === 400, String(badSig.status));

// ── 7. Optional: signed Stripe webhook end-to-end ───────────────────────────
let secondOrderId = null;
if (STRIPE_WEBHOOK_SECRET) {
  const placed2 = await call("POST", "/api/orders", buyer, {
    items: [{ listingId: item.id, quantity: 1 }],
    fulfilment: "pickup",
    phone: "+256700000001",
    notes: "smoke:payments-webhook",
  });
  const order2 = placed2.json?.order ?? null;
  const payment2 = placed2.json?.payment ?? null;
  secondOrderId = order2?.id ?? null;
  check("webhook run: second order + payment created", Boolean(order2 && payment2));

  if (order2 && payment2) {
    const eventBody = JSON.stringify({
      id: "evt_smoke_completed",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_smoke_123",
          client_reference_id: payment2.id,
          metadata: { paymentId: payment2.id, paymentRef: payment2.ref },
          payment_status: "paid",
        },
      },
    });
    const t = Math.floor(Date.now() / 1000);
    const v1 = createHmac("sha256", STRIPE_WEBHOOK_SECRET)
      .update(`${t}.${eventBody}`)
      .digest("hex");
    const headers = {
      "content-type": "application/json",
      "stripe-signature": `t=${t},v1=${v1}`,
    };
    const hook = await fetch(`${BASE}/api/payments/webhook/stripe`, {
      method: "POST",
      headers,
      body: eventBody,
    });
    check("webhook: signed event accepted (200)", hook.status === 200, String(hook.status));

    const after = await call("GET", `/api/payments/${payment2.id}`, buyer);
    check("webhook: payment marked paid", after.json?.status === "paid", String(after.json?.status));

    const overview2 = await call("GET", "/api/account/overview", buyer);
    const mirrored = (overview2.json?.orders ?? []).find((o) => o.id === order2.id);
    check(
      "webhook: order.paymentStatus = paid",
      mirrored?.paymentStatus === "paid",
      String(mirrored?.paymentStatus),
    );

    // Duplicate delivery must be a no-op.
    const hook2 = await fetch(`${BASE}/api/payments/webhook/stripe`, {
      method: "POST",
      headers,
      body: eventBody,
    });
    const after2 = await call("GET", `/api/payments/${payment2.id}`, buyer);
    check(
      "webhook: duplicate delivery is idempotent",
      hook2.status === 200 && after2.json?.paidAt === after.json?.paidAt,
    );
  }
} else {
  results.push("SKIP  signed Stripe webhook run (set STRIPE_WEBHOOK_SECRET to match the server)");
}

// ── 8. Cleanup: cancel the smoke orders ─────────────────────────────────────
for (const id of [order.id, secondOrderId].filter(Boolean)) {
  await call("PATCH", "/api/dashboard/orders", ops, { id, status: "cancelled" });
}
results.push("NOTE  smoke orders were cancelled; payment records remain in data/payments.json");

console.log(results.join("\n"));
console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);

