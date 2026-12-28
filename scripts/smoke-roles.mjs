/**
 * Smoke test: staff roles must match the single permission table.
 *
 * Logs in as each seeded staff account (admin / sales / ops) and asserts, for
 * every dashboard API endpoint and every dashboard page, the exact expected
 * outcome (200 = allowed, 403 = forbidden, "denied" = the 403 screen renders).
 *
 * It enumerates the route/page files on disk and fails if a new one appears
 * without an expected outcome, so this test breaks the moment roles drift.
 *
 * CAPS below is the independent expectation — it MUST mirror
 * `src/lib/permissions.ts`. If you change one, change the other.
 *
 * Usage:
 *   npm run build && npm run start -- -p 3011 && npm run seed:test-accounts
 *   node scripts/smoke-roles.mjs
 */
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3011";
const PASSWORD = "IgniteTest2026!";
const ROOT = process.cwd();

/** Independent copy of src/lib/permissions.ts (admin is implicitly everything). */
const CAPS = {
  sales_agent: [
    "leads:view",
    "leads:edit",
    "customers:view",
    "inventory:view",
    "equipment:view",
    "licences:view",
    "calls:edit",
  ],
  ops_agent: [
    "bookings:view",
    "bookings:edit",
    "orders:view",
    "orders:edit",
    "mechanic_bookings:view",
    "mechanic_bookings:edit",
    "hosts:view",
    "hosts:edit",
    "hosts:delete",
    "partners:view",
    "partners:edit",
    "partners:delete",
    "sell_requests:view",
    "sell_requests:edit",
    "sell_requests:delete",
    "licences:view",
    "licences:edit",
    "students:view",
    "students:edit",
    "inventory:view",
    "inventory:edit",
    "equipment:view",
    "equipment:edit",
    "payments:view",
    "payments:edit",
    "payouts:view",
    "customers:view",
    "calls:edit",
  ],
};

function can(role, cap) {
  if (cap === null) return true;
  if (role === "admin") return true;
  return (CAPS[role] ?? []).includes(cap);
}

// GET endpoints → capability (null = any signed-in staff member).
const GET_ROUTES = {
  "/api/dashboard/agents": "agents:view",
  "/api/dashboard/audit": "audit:view",
  "/api/dashboard/bookings": "bookings:view",
  "/api/dashboard/calls/log": "calls:view",
  "/api/dashboard/cars": "inventory:view",
  "/api/dashboard/customers": "customers:view",
  "/api/dashboard/competitions": "students:view",
  "/api/dashboard/enrollments": "students:view",
  "/api/dashboard/equipment": "equipment:view",
  "/api/dashboard/hosts": "hosts:view",
  "/api/dashboard/licenses": "licences:view",
  "/api/dashboard/mechanics": "partners:view",
  "/api/dashboard/mechanics/bookings": "mechanic_bookings:view",
  "/api/dashboard/notifications": null,
  "/api/dashboard/orders": "orders:view",
  "/api/dashboard/payments": "payments:view",
  "/api/dashboard/payouts": "payouts:view",
  "/api/dashboard/preferences": null,
  "/api/dashboard/providers": "partners:view",
  "/api/dashboard/sell-requests": "sell_requests:view",
  "/api/dashboard/stats": null,
  "/api/dashboard/submissions": "leads:view",
  "/api/dashboard/submissions/[id]": "leads:view",
  "/api/dashboard/trips": "bookings:view",
  "/api/dashboard/today": null,
  "/api/dashboard/board": null,
};

// Write-only / self-service endpoints (present but not a GET route).
const WRITE_ROUTES = new Set([
  "/api/dashboard/agents/password",
  "/api/dashboard/calls",
  "/api/dashboard/cars/import",
  "/api/dashboard/cars/upload",
  "/api/dashboard/enrollments/[id]",
  "/api/dashboard/bookings/[id]/trip",
  "/api/dashboard/equipment/import",
  "/api/dashboard/equipment/upload",
  "/api/dashboard/hosts/import",
  "/api/dashboard/notify-test",
  "/api/dashboard/preferences/backdrop",
  "/api/dashboard/providers/subscription",
  "/api/dashboard/submissions/assign",
  "/api/dashboard/submissions/[id]/activity",
]);

// Pages → capability (null = any signed-in staff member). /dashboard/login has
// no guard and is excluded.
const PAGE_CAPS = {
  "/dashboard": null,
  "/dashboard/board": null,
  "/dashboard/leads": "leads:view",
  "/dashboard/bookings": "bookings:view",
  "/dashboard/cars": "inventory:view",
  "/dashboard/equipment": "equipment:view",
  "/dashboard/sell-requests": "sell_requests:view",
  "/dashboard/orders": "orders:view",
  "/dashboard/customers": "customers:view",
  "/dashboard/mechanics": "partners:view",
  "/dashboard/hosts": "hosts:view",
  "/dashboard/providers": "partners:view",
  "/dashboard/agents": "agents:view",
  "/dashboard/students": "students:view",
  "/dashboard/competitions": "students:view",
  "/dashboard/licenses": "licences:view",
  "/dashboard/payments": "payments:view",
  "/dashboard/payouts": "payouts:view",
  "/dashboard/calls": "calls:view",
  "/dashboard/audit": "audit:view",
  "/dashboard/settings": null,
};

const results = [];
let failed = 0;
function check(name, ok, detail = "") {
  results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed += 1;
}

function listRouteFiles(dir) {
  const out = [];
  const walk = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name === "route.ts") out.push(full);
    }
  };
  walk(dir);
  return out;
}

function listPageFiles(dir) {
  const out = [];
  const walk = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name === "page.tsx") out.push(full);
    }
  };
  walk(dir);
  return out;
}

function cookieFrom(res) {
  const list = res.headers.getSetCookie?.() ?? [res.headers.get("set-cookie") ?? ""];
  return list.map((c) => c.split(";")[0].trim()).filter(Boolean).join("; ");
}

async function req(method, urlPath, cookie = "", body) {
  const res = await fetch(`${BASE}${urlPath}`, {
    method,
    redirect: "manual",
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, text };
}

async function login(email) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  if (res.status !== 200) throw new Error(`login failed for ${email}: ${res.status}`);
  return cookieFrom(res);
}

// ── New-file guard: every route/page must be accounted for ──────────────
{
  const routeDir = path.join(ROOT, "src", "app", "api", "dashboard");
  for (const file of listRouteFiles(routeDir)) {
    const rel = "/api/dashboard/" +
      path.relative(routeDir, file).replace(/\\/g, "/").replace(/\/route\.ts$/, "");
    if (!(rel in GET_ROUTES) && !WRITE_ROUTES.has(rel)) {
      check(`new route accounted for: ${rel}`, false, "add an expected outcome to smoke-roles.mjs");
    }
  }
  const pageDir = path.join(ROOT, "src", "app", "dashboard");
  for (const file of listPageFiles(pageDir)) {
    const relFile = path.relative(pageDir, file).replace(/\\/g, "/");
    const relDir = relFile === "page.tsx" ? "" : relFile.replace(/\/page\.tsx$/, "");
    const rel = "/dashboard" + (relDir ? `/${relDir}` : "");
    if (rel === "/dashboard/login") continue;
    if (!(rel in PAGE_CAPS)) {
      check(`new page accounted for: ${rel}`, false, "add an expected outcome to smoke-roles.mjs");
    }
  }
}

const roles = [
  ["admin", "admin@test.igniterv.co.ug"],
  ["sales_agent", "sales@test.igniterv.co.ug"],
  ["ops_agent", "ops@test.igniterv.co.ug"],
];

try {
  for (const [roleKey, email] of roles) {
    const cookie = await login(email);
    check(`login ${roleKey}`, Boolean(cookie));

    // ── API GETs ───────────────────────────────────────────────────────
    for (const [route, cap] of Object.entries(GET_ROUTES)) {
      const url = route.replace("[id]", "test-sub-enroll");
      const res = await req("GET", url, cookie);
      const expected = can(roleKey, cap) ? 200 : 403;
      check(`${roleKey} GET ${route}`, res.status === expected, `got ${res.status}, want ${expected}`);
    }

    // ── Representative write denials (guard runs before body validation) ──
    const writes = [
      ["POST", "/api/dashboard/cars", "inventory:edit"],
      ["POST", "/api/dashboard/cars/import", "inventory:edit"],
      ["POST", "/api/dashboard/equipment/import", "inventory:edit"],
      ["POST", "/api/dashboard/hosts/import", "hosts:edit"],
      ["PATCH", "/api/dashboard/bookings", "bookings:edit"],
      ["PATCH", "/api/dashboard/enrollments/test-enroll-standard", "students:edit"],
      ["PATCH", "/api/dashboard/submissions", "leads:edit"],
      ["PATCH", "/api/dashboard/payouts", "payouts:edit"],
      ["POST", "/api/dashboard/preferences/backdrop", "agents:edit"],
      ["PATCH", "/api/dashboard/preferences/backdrop", "agents:edit"],
    ];
    for (const [method, route, cap] of writes) {
      const res = await req(method, route, cookie, {});
      if (!can(roleKey, cap)) {
        check(`${roleKey} ${method} ${route}`, res.status === 403, `got ${res.status}, want 403`);
      } else {
        check(`${roleKey} ${method} ${route} (guard passes)`, res.status !== 403, `got ${res.status}`);
      }
    }

    // DELETE /api/dashboard/preferences/backdrop removes the shared photo and
    // its file: an allowed role must not actually call it here (smoke-band
    // covers the admin delete), but the denied roles are still checked.
    const deletes = [["DELETE", "/api/dashboard/preferences/backdrop", "agents:edit"]];
    for (const [method, route, cap] of deletes) {
      if (can(roleKey, cap)) {
        check(`${roleKey} ${method} ${route} (guard passes, not sent)`, true, "would delete live data");
        continue;
      }
      const res = await req(method, route, cookie);
      check(`${roleKey} ${method} ${route}`, res.status === 403, `got ${res.status}, want 403`);
    }

    // ── Pages ──────────────────────────────────────────────────────────
    for (const [page, cap] of Object.entries(PAGE_CAPS)) {
      const res = await req("GET", page, cookie);
      const allowed = can(roleKey, cap);
      if (allowed) {
        const ok =
          res.status === 200 && res.text.includes("Loading") && !res.text.includes("don't have access");
        check(`${roleKey} GET ${page}`, ok, `status ${res.status}`);
      } else {
        const ok = res.status === 200 && res.text.includes("don't have access");
        check(`${roleKey} GET ${page} (403 screen)`, ok, `status ${res.status}`);
      }
    }
  }

  // ── Sales customer-list data restriction (Task 4) ─────────────────────────
  {
    const salesCookie = await login("sales@test.igniterv.co.ug");
    const r = await req("GET", "/api/dashboard/customers", salesCookie);
    let list = [];
    try { list = JSON.parse(r.text); } catch {}
    const okShape =
      r.status === 200 &&
      Array.isArray(list) &&
      list.length > 0 &&
      list.every(
        (c) =>
          "name" in c && "phone" in c && "purposes" in c && "lastActivityAt" in c && !("email" in c),
      );
    check("sales customer list omits email", okShape);
  }
  {
    const opsCookie = await login("ops@test.igniterv.co.ug");
    const r = await req("GET", "/api/dashboard/customers", opsCookie);
    let list = [];
    try { list = JSON.parse(r.text); } catch {}
    const okShape =
      r.status === 200 && Array.isArray(list) && list.length > 0 && list.every((c) => "email" in c);
    check("ops customer list includes email", okShape);
  }

  // ── Unauthenticated: dashboard pages redirect to login ───────────────────
  const anon = await req("GET", "/dashboard/bookings");
  check("anonymous /dashboard/bookings redirects", anon.status === 307 || anon.status === 303, `got ${anon.status}`);
  const anonApi = await req("GET", "/api/dashboard/bookings");
  check("anonymous /api/dashboard/bookings → 401", anonApi.status === 401, `got ${anonApi.status}`);
} catch (e) {
  check("smoke run completes", false, e.message);
}

const passed = results.filter((r) => r.startsWith("PASS")).length;
const total = results.filter((r) => !r.startsWith("INFO")).length;
console.log(results.join("\n"));
console.log(`\n${passed}/${total} checks passed`);
process.exit(failed ? 1 : 0);
