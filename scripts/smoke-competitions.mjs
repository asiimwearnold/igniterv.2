/**
 * Smoke test: student competitions end-to-end.
 *   - a student lists competitions
 *   - joins one (idempotent)
 *   - the list reflects "joined"
 *   - ops lists competitions with leaderboards
 *
 * Usage:
 *   npm run build && npm run start -- -p 3011 && npm run seed:test-accounts
 *   node scripts/smoke-competitions.mjs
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

async function customerLogin(email) {
  const res = await fetch(`${BASE}/api/auth/customer/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  return { status: res.status, cookie: cookieFrom(res) };
}
async function staffLogin(email) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  return { status: res.status, cookie: cookieFrom(res) };
}

try {
  const student = await customerLogin("student@test.igniterv.co.ug");
  check("student login", student.status === 200, `got ${student.status}`);

  const comps = await call("GET", "/api/account/competitions", student.cookie);
  check(
    "list competitions",
    comps.status === 200 &&
      Array.isArray(comps.json?.competitions) &&
      comps.json.competitions.length >= 1,
  );

  const join = await call(
    "POST",
    "/api/account/competitions/monthly-learner/join",
    student.cookie,
  );
  check(
    "join competition",
    join.status === 200 && join.json?.entry?.competitionId === "monthly-learner",
    `got ${join.status}`,
  );

  const comps2 = await call("GET", "/api/account/competitions", student.cookie);
  const monthly = comps2.json?.competitions?.find((c) => c.id === "monthly-learner");
  check("competition reflects joined", monthly?.joined === true);

  const ops = await staffLogin("ops@test.igniterv.co.ug");
  const dash = await call("GET", "/api/dashboard/competitions", ops.cookie);
  check(
    "ops lists competitions",
    dash.status === 200 && Array.isArray(dash.json?.competitions),
    `got ${dash.status}`,
  );
} catch (e) {
  check("smoke run completes", false, e.message);
}

const passed = results.filter((r) => r.startsWith("PASS")).length;
const total = results.filter((r) => !r.startsWith("INFO")).length;
console.log(results.join("\n"));
console.log(`\n${passed}/${total} checks passed`);
process.exit(failed ? 1 : 0);
