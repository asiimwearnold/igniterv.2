/**
 * Smoke test: rental trip telemetry end-to-end.
 *
 *   - ops simulates a trip on the seeded rental booking
 *   - the trip is labelled "simulated" and has a positive distance
 *   - ops lists it in /api/dashboard/trips
 *   - the renter reads their own trip
 *   - a different customer is denied (404)
 *
 * Usage:
 *   npm run build && npm run start -- -p 3011 && npm run seed:test-accounts
 *   node scripts/smoke-trip.mjs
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
  const ok = typeof res.ok === "boolean" ? res.ok : res.status >= 200 && res.status < 300;
  if (!ok) return "";
  const list = res.headers.getSetCookie?.() ?? [res.headers.get("set-cookie") ?? ""];
  return list.map((c) => c.split(";")[0].trim()).filter(Boolean).join("; ");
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
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, json };
}

async function staffLogin(email) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  return { status: res.status, cookie: cookieFrom(res) };
}
async function customerLogin(email) {
  const res = await fetch(`${BASE}/api/auth/customer/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  return { status: res.status, cookie: cookieFrom(res) };
}

try {
  const ops = await staffLogin("ops@test.igniterv.co.ug");
  check("ops login", ops.status === 200, `got ${ops.status}`);

  const sim = await call(
    "POST",
    "/api/dashboard/bookings/test-booking-1/trip",
    ops.cookie,
    { action: "simulate" },
  );
  check("ops simulate trip", sim.status === 200, `got ${sim.status}`);
  const view = sim.json?.view;
  check("simulated trip is labelled simulated", view?.simulated === true);
  check(
    "simulated trip has distance",
    (view?.summary?.distanceKm ?? 0) > 0,
    `distance=${view?.summary?.distanceKm}km`,
  );

  const trips = await call("GET", "/api/dashboard/trips", ops.cookie);
  check(
    "ops lists active trips",
    trips.status === 200 &&
      Array.isArray(trips.json) &&
      trips.json.some((t) => t.booking.id === "test-booking-1"),
  );

  const renter = await customerLogin("renter@test.igniterv.co.ug");
  check("renter login", renter.status === 200, `got ${renter.status}`);
  const mine = await call("GET", "/api/account/bookings/test-booking-1/trip", renter.cookie);
  check(
    "renter reads own trip",
    mine.status === 200 && mine.json?.trip?.simulated === true,
    `got ${mine.status}`,
  );

  const ov = await call("GET", "/api/account/overview", renter.cookie);
  check(
    "overview includes active trip flag",
    ov.status === 200 && ov.json?.trips?.["test-booking-1"]?.active === true,
  );

  const buyer = await customerLogin("buyer@test.igniterv.co.ug");
  const other = await call("GET", "/api/account/bookings/test-booking-1/trip", buyer.cookie);
  check("non-owner cannot read trip", other.status === 404, `got ${other.status}`);
} catch (e) {
  check("smoke run completes", false, e.message);
}

const passed = results.filter((r) => r.startsWith("PASS")).length;
const total = results.filter((r) => !r.startsWith("INFO")).length;
console.log(results.join("\n"));
console.log(`\n${passed}/${total} checks passed`);
process.exit(failed ? 1 : 0);
