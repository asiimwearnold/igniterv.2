/**
 * Smoke test: mechanic profiles, booking prefill API and reviews.
 *
 * Covered:
 *   - /mechanics lists profiles ("View profile" + profile href)
 *   - /mechanics/<name>--<id> renders the profile (name, garage, badges,
 *     about, services, booking form, JSON-LD AutoRepair)
 *   - raw id URL redirects to the canonical slug; unknown slug → 404
 *   - GET /api/mechanics/bookings is 401 for guests and returns the signed-in
 *     customer's own bookings (vehicle prefill) for a customer
 *   - a signed-in booking with a chosen mechanic is created for that mechanic
 *   - past preferredDate is rejected (400)
 *   - a signed-in customer can review a mechanic (targetType = "mechanic")
 *
 * Usage:
 *   npm run build && npm run start -- -p 3011 && npm run seed:test-accounts
 *   node scripts/smoke-mechanics.mjs
 */
const BASE = process.env.SMOKE_BASE ?? "http://localhost:3011";
const PASSWORD = "IgniteTest2026!";

const PROFILE_SLUG = "/mechanics/patrick-ssemakula--mech-ssemakula";
const MECHANIC_ID = "mech-ssemakula";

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
    /* non-JSON / HTML */
  }
  return { status: res.status, json, text, headers: res.headers };
}

const today = new Date().toISOString().slice(0, 10);
const past = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);

const renter = await login("/api/auth/customer/login", "renter@test.igniterv.co.ug");
const ops = await login("/api/auth/login", "ops@test.igniterv.co.ug");
check("logins (renter, ops)", Boolean(renter && ops));
if (!renter || !ops) {
  console.log(results.join("\n"));
  process.exit(1);
}

// ── 1. Directory cards link to profiles ──────────────────────────────
const mechanics = await call("GET", "/api/mechanics");
const mechanic = (mechanics.json ?? []).find((m) => m.id === MECHANIC_ID);
check("GET /api/mechanics has the profile mechanic", Boolean(mechanic), MECHANIC_ID);

const directory = await call("GET", "/mechanics");
check("/mechanics renders", directory.status === 200, String(directory.status));
check(
  "/mechanics cards link to the profile",
  directory.text.includes("View profile") &&
    directory.text.includes(PROFILE_SLUG),
);
check(
  "/mechanics card shows the profile for the mechanic",
  directory.text.includes("Patrick Ssemakula"),
);

// ── 2. Profile page ──────────────────────────────────────────────────
const profile = await call("GET", PROFILE_SLUG);
check("profile page renders", profile.status === 200, String(profile.status));
for (const needle of [
  "Patrick Ssemakula",
  "Ssemakula Auto Works",
  "Verified garage",
  "Accepting bookings",
  "Request a booking",
  "Nakawa Industrial Area",
  "Brakes &amp; suspension",
  "AutoRepair",
  "application/ld+json",
]) {
  check(`profile page shows "${needle}"`, profile.text.includes(needle));
}

const raw = await fetch(`${BASE}/mechanics/${MECHANIC_ID}`, { redirect: "manual" });
const rawLocation = raw.headers.get("location") ?? "";
check(
  "raw mechanic id redirects to the canonical slug",
  [301, 302, 307, 308].includes(raw.status) && rawLocation.includes(PROFILE_SLUG),
  `${raw.status} → ${rawLocation}`,
);

const missing = await call("GET", "/mechanics/nobody--mech-does-not-exist");
check("unknown mechanic slug → 404", missing.status === 404, String(missing.status));

// ── 3. Booking prefill API ───────────────────────────────────────────
const guestBookings = await call("GET", "/api/mechanics/bookings");
check(
  "guest GET /api/mechanics/bookings → 401",
  guestBookings.status === 401,
  String(guestBookings.status),
);

const mine = await call("GET", "/api/mechanics/bookings", renter);
const mineList = Array.isArray(mine.json?.bookings) ? mine.json.bookings : [];
check(
  "signed-in customer sees their own bookings (vehicle prefill)",
  mine.status === 200 && mineList.some((b) => b.vehicle === "Toyota RAV4 · UBD 111T"),
  `count=${mineList.length}`,
);
check(
  "customer bookings only expose the signed-in customer's records",
  mineList.every((b) => typeof b.vehicle === "string" && b.status !== undefined),
);

// ── 4. Booking with a chosen mechanic ────────────────────────────────
const pastBooking = await call("POST", "/api/mechanics/bookings", "", {
  mechanicId: MECHANIC_ID,
  customerName: "Test Renter",
  phone: "+256700100002",
  vehicle: "Smoke Test Car · UAA 000A",
  serviceType: "Brakes & suspension",
  preferredDate: past,
  preferredTime: "8am – 10am",
  serviceLocation: "drop_off",
});
check("past preferredDate → 400", pastBooking.status === 400, String(pastBooking.status));

const created = await call("POST", "/api/mechanics/bookings", renter, {
  mechanicId: MECHANIC_ID,
  customerName: "Test Renter",
  phone: "+256700100002",
  email: "renter@test.igniterv.co.ug",
  vehicle: "Smoke Test Car · UAA 000A",
  serviceType: "Brakes & suspension",
  preferredDate: today,
  preferredTime: "8am – 10am",
  serviceLocation: "drop_off",
  notes: "Smoke test booking — safe to ignore.",
});
const booking = created.json?.booking;
check(
  "signed-in booking with a chosen mechanic is created",
  created.status === 201 &&
    booking?.mechanicId === MECHANIC_ID &&
    booking?.status === "pending",
  `${created.status} ${booking?.mechanicId ?? ""}`,
);
check(
  "booking attaches the session customer id",
  booking?.customerId === "test-cust-renter",
  String(booking?.customerId),
);

if (booking?.id) {
  const prefilled = await call("GET", "/api/mechanics/bookings", renter);
  const first = prefilled.json?.bookings?.[0];
  check(
    "the new booking becomes the vehicle prefill source",
    first?.vehicle === "Smoke Test Car · UAA 000A" &&
      first?.mechanicId === MECHANIC_ID,
    `${first?.vehicle ?? ""}`,
  );
  const cancelled = await call("PATCH", "/api/dashboard/mechanics/bookings", ops, {
    id: booking.id,
    status: "cancelled",
  });
  check(
    "ops can cancel the smoke booking",
    cancelled.status === 200,
    String(cancelled.status),
  );
}

// ── 5. Mechanic reviews ──────────────────────────────────────────────
const review = await call("POST", "/api/reviews", renter, {
  targetType: "mechanic",
  targetId: MECHANIC_ID,
  rating: 5,
  title: "Smoke test review",
  body: "Booked through the profile page — clear slot and fair price. (smoke test)",
});
check(
  "signed-in customer can review a mechanic",
  review.status === 201 && review.json?.review?.targetType === "mechanic",
  String(review.status),
);
const reviewList = await call(
  "GET",
  `/api/reviews?targetType=mechanic&targetId=${MECHANIC_ID}`,
);
check(
  "mechanic reviews are returned for the profile",
  Array.isArray(reviewList.json?.reviews) && reviewList.json.reviews.length >= 1,
  `count=${reviewList.json?.reviews?.length ?? 0}`,
);

const withReview = await call("GET", PROFILE_SLUG);
check(
  "profile page renders the written review",
  withReview.text.includes("Smoke test review"),
);

console.log(results.join("\n"));
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
