/**
 * Smoke test: self-service account creation (customer / student / partner entry).
 *
 * Covered:
 *   - registering with only a guest's phone no longer inherits guest bookings
 *     (no claim-on-registration by a single matching field)
 *   - guest records still show when BOTH email and phone match the account
 *   - the account API never returns a licence application's NIN (nationalId),
 *     only nationalIdOnFile
 *   - invalid partner registration is rejected without creating anything
 *   - directory banners deep-link to the right partner kind
 *
 * Creates two temporary customers plus one guest booking (the fixture the
 * matching check needs) and removes/cancels them again on exit, so the suite
 * passes on its own on a fresh seed.
 *
 * Usage:
 *   npm run build && npm run start -- -p 3011 && npm run seed:test-accounts
 *   node scripts/smoke-accounts.mjs
 */
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3011";
const PASSWORD = "IgniteTest2026!";
const DATA = process.env.DATA_DIR ?? path.join(process.cwd(), "data");

const GUEST_PHONE = "+256700000099";
const GUEST_EMAIL = "guest@example.com";
const SOLO_EMAIL = "acct-smoke-solo@test.igniterv.co.ug";
const TEMP_EMAILS = [SOLO_EMAIL, GUEST_EMAIL];

const results = [];
let failed = 0;

function check(name, ok, detail = "") {
  results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed += 1;
}

/** Works with a raw fetch Response or a `call()` result (which carries status). */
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
  try {
    json = JSON.parse(text);
  } catch {
    /* non-JSON / HTML */
  }
  return { status: res.status, json, text, headers: res.headers };
}

/** Remove temp customers from data/customers.json (idempotent re-runs). */
function removeCustomers(emails) {
  const file = path.join(DATA, "customers.json");
  if (!fs.existsSync(file)) return 0;
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  const before = data.customers.length;
  data.customers = data.customers.filter(
    (c) => !emails.includes(String(c.email).toLowerCase()),
  );
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
  return before - data.customers.length;
}

removeCustomers(TEMP_EMAILS);

function isoPlusDays(n) {
  return new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
}

let guestBookingId = null;

try {
  // ── 1. Phone-only match must not surface guest bookings ───────────────
  const soloReg = await call("POST", "/api/auth/customer/register", "", {
    name: "Smoke Solo Account",
    email: SOLO_EMAIL,
    phone: GUEST_PHONE,
    password: PASSWORD,
    purposes: ["rent"],
  });
  check("register a new customer", soloReg.status === 201, String(soloReg.status));

  const soloCookie = cookieFrom(soloReg);
  const solo = await call("GET", "/api/account/overview", soloCookie);
  check("new customer overview loads", solo.status === 200, String(solo.status));
  const soloBookings = solo.json?.bookings ?? [];
  check(
    "phone-only match does not inherit guest bookings",
    soloBookings.length === 0,
    `bookings=${soloBookings.length}`,
  );
  check(
    "new customer starts with no inherited records",
    (solo.json?.mechanicBookings ?? []).length === 0 &&
      (solo.json?.sellRequests ?? []).length === 0 &&
      (solo.json?.hostApplications ?? []).length === 0 &&
      (solo.json?.enrollments ?? []).length === 0 &&
      (solo.json?.licenseApplications ?? []).length === 0,
  );
  // ── 2. Email AND phone match still shows the guest record ─────────────
  // The guest booking is created here rather than borrowed from smoke:stock,
  // so this suite passes on its own on a fresh seed. A random far-future window
  // keeps repeat runs from colliding with earlier bookings on the same car.
  const cars = await call("GET", "/api/cars");
  const rentable = (Array.isArray(cars.json) ? cars.json : []).find(
    (c) =>
      c.available !== false &&
      (c.listingMode === "rent" || c.listingMode === "sale_and_rent") &&
      c.dailyRate > 0,
  );
  check("rentable car found for the guest booking", Boolean(rentable), rentable?.name);
  if (rentable) {
    const offset = 200 + Math.floor(Math.random() * 1500);
    const guestBooking = await call("POST", "/api/bookings", "", {
      kind: "car_rental",
      itemId: rentable.id,
      customerName: "Guest Renter",
      phone: GUEST_PHONE,
      email: GUEST_EMAIL,
      startDate: isoPlusDays(offset),
      endDate: isoPlusDays(offset + 2),
    });
    guestBookingId = guestBooking.json?.booking?.id ?? null;
    check(
      "guest booking created as the matching fixture",
      guestBooking.status === 201 && Boolean(guestBookingId),
      String(guestBooking.status),
    );
  }

  const matchReg = await call("POST", "/api/auth/customer/register", "", {
    name: "Smoke Guest Match",
    email: GUEST_EMAIL,
    phone: GUEST_PHONE,
    password: PASSWORD,
  });
  check(
    "register with the guest email + phone",
    matchReg.status === 201,
    String(matchReg.status),
  );
  const matchCookie = cookieFrom(matchReg);
  const matched = await call("GET", "/api/account/overview", matchCookie);
  const matchedBookings = matched.json?.bookings ?? [];
  check(
    "matching email + phone finds the guest booking",
    matchedBookings.length >= 1 &&
      matchedBookings.every((b) => b.customerName === "Guest Renter"),
    `bookings=${matchedBookings.length}`,
  );

  // ── 3. NIN never leaves the account API ───────────────────────────────
  const studentLogin = await call("POST", "/api/auth/customer/login", "", {
    email: "student@test.igniterv.co.ug",
    password: PASSWORD,
  });
  const studentCookie = cookieFrom(studentLogin);
  check("student login", Boolean(studentCookie));
  const student = await call("GET", "/api/account/overview", studentCookie);
  const apps = student.json?.licenseApplications ?? [];
  check(
    "student sees their licence application",
    student.status === 200 && apps.length >= 1,
    `count=${apps.length}`,
  );
  check(
    "licence application omits the NIN value",
    // `documents.nationalId` (a received-tick boolean) may remain; the NIN
    // string field and its value must not.
    !student.text.includes('"nationalId":"') &&
      apps.every((a) => !("nationalId" in a)),
  );
  check(
    "licence application reports nationalIdOnFile instead",
    apps.length >= 1 &&
      apps.every((a) => typeof a.nationalIdOnFile === "boolean") &&
      apps.some((a) => a.nationalIdOnFile === true),
  );
  check(
    "student still sees their enrolment",
    (student.json?.enrollments ?? []).length >= 1,
  );

  // ── 4. Partner registration validation ────────────────────────────────
  const badPartner = await call("POST", "/api/partner/register", "", {
    kind: "mechanic",
    businessName: "",
    contactName: "",
    email: "not-an-email",
    phone: "1",
    location: "",
    services: [],
    password: "short",
  });
  check(
    "invalid partner application → 400",
    badPartner.status === 400,
    String(badPartner.status),
  );

  // ── 5. Entry points route to the right partner kind ───────────────────
  const mechanicsPage = await call("GET", "/mechanics");
  check(
    "/mechanics banner links to the mechanic application",
    mechanicsPage.status === 200 &&
      mechanicsPage.text.includes("List your garage") &&
      mechanicsPage.text.includes("/partners?kind=mechanic"),
  );
  const equipmentPage = await call("GET", "/equipment");
  check(
    "/equipment banner links to the equipment reseller application",
    equipmentPage.status === 200 &&
      equipmentPage.text.includes("/partners?kind=equipment_reseller"),
  );
  const partnersPage = await call("GET", "/partners?kind=equipment_reseller");
  check(
    "/partners renders the application form with a kind deep link",
    partnersPage.status === 200 &&
      partnersPage.text.includes('id="partner-apply"') &&
      partnersPage.text.includes("Create your partner account"),
  );
  check(
    "/partners?kind=equipment_reseller preselects the reseller form",
    partnersPage.text.includes("Typical item price from"),
  );
  const mechanicPartnerPage = await call("GET", "/partners?kind=mechanic");
  check(
    "/partners?kind=mechanic preselects the mechanic form",
    mechanicPartnerPage.text.includes("From-price for a standard service"),
  );
} finally {
  // Clean up the guest booking fixture through the dashboard (cancelling also
  // expires its pending payment) so repeat runs and other suites see the same
  // state they started with.
  if (guestBookingId) {
    const opsLogin = await call("POST", "/api/auth/login", "", {
      email: "ops@test.igniterv.co.ug",
      password: PASSWORD,
    });
    const ops = cookieFrom(opsLogin);
    const cancelled = ops
      ? await call("PATCH", "/api/dashboard/bookings", ops, {
          id: guestBookingId,
          status: "cancelled",
        })
      : { status: 0 };
    results.push(
      `INFO  guest booking fixture ${cancelled.status === 200 ? "cancelled" : `not cancelled (${cancelled.status})`}`,
    );
  }
  const removed = removeCustomers(TEMP_EMAILS);
  results.push(`INFO  removed ${removed} temporary customer record(s)`);
}

const passed = results.filter((r) => r.startsWith("PASS")).length;
const total = results.filter((r) => !r.startsWith("INFO")).length;
console.log(results.join("\n"));
console.log(`\n${passed}/${total} checks passed`);
process.exit(failed ? 1 : 0);

