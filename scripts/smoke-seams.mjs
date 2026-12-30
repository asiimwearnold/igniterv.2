#!/usr/bin/env node
/**
 * Seam checks (docs/v3.0-architecture-review.md phase S).
 *
 * The platform seams are pure code, so this suite checks the invariants a
 * browser suite cannot: that the event names used by the transition tables
 * exist in the closed event union, that every status of an aggregate is covered
 * by its transition table, that the actor access table does not shadow the
 * staff resource table, and that the worker entrypoint fails closed without a
 * secret.
 *
 * Usage: npm run smoke:seams   (a server is optional; the live check skips)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = (process.env.SMOKE_BASE ?? "http://localhost:3011").replace(/\/$/, "");

const results = [];
let failed = 0;
function check(name, ok, detail = "") {
  results.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` - ${detail}` : ""}`);
  if (!ok) failed += 1;
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

/** Every string literal inside a tagged union in types.ts. */
function unionLiterals(source, typeName) {
  const match = source.match(new RegExp(`export type ${typeName}\\s*=([\\s\\S]*?);`));
  if (!match) return [];
  return [...match[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
}

const types = read("src/lib/types.ts");
const events = read("src/platform/events.ts");
const transitions = read("src/platform/transitions.ts");
const access = read("src/platform/access.ts");
const permissions = read("src/lib/permissions.ts");

// 1. Event union is closed and unique.
const eventTypes = [...events.matchAll(/^\s*"([a-z_.]+)",$/gm)].map((m) => m[1]);
check("event union has no duplicates", eventTypes.length > 0 && new Set(eventTypes).size === eventTypes.length, `${eventTypes.length} events`);

// 2. Every event name used in a transition table exists in the union.
const tableEvents = [...transitions.matchAll(/"([a-z_.]+)":\s*"/g)].map((m) => m[1]);
const unknownEvents = [...new Set(tableEvents.filter((name) => !eventTypes.includes(name)))];
check(
  "transition tables only use events from the union",
  unknownEvents.length === 0,
  unknownEvents.length ? `unknown: ${unknownEvents.join(", ")}` : `${new Set(tableEvents).size} events used`,
);

// 3. Every status of an aggregate is a key of its transition table.
const STATUS_COVERAGE = [
  ["OrderStatus", "ORDER_TRANSITIONS"],
  ["BookingStatus", "BOOKING_TRANSITIONS"],
  ["SellRequestStatus", "LISTING_TRANSITIONS"],
  ["MechanicBookingStatus", "JOB_TRANSITIONS"],
];
for (const [typeName, tableName] of STATUS_COVERAGE) {
  const statuses = unionLiterals(types, typeName);
  const block = transitions.match(new RegExp(`export const ${tableName}[\\s\\S]*?\\n\\};`));
  const missing = statuses.filter((status) => !block || !new RegExp(`\\b${status}:`).test(block[0]));
  check(
    `${tableName} covers every ${typeName}`,
    statuses.length > 0 && missing.length === 0,
    missing.length ? `missing: ${missing.join(", ")}` : `${statuses.length} statuses`,
  );
}

// 4. The access layer does not shadow a staff resource that already exists.
// Only the staff extras are compared: customers and partners legitimately reuse
// resource names such as "orders" for their own scoped view.
const staffResources = unionLiterals(permissions, "Resource");
const staffExtraBlock = access.match(/const STAFF_EXTRA[\s\S]*?\n\};/)?.[0] ?? "";
const extraKeys = [...staffExtraBlock.matchAll(/^\s*"([a-z_]+):(view|edit)":/gm)].map((m) => m[1]);
const extraResources = [...new Set(extraKeys)];
const shadowed = extraResources.filter((resource) => staffResources.includes(resource));
check(
  "access extras do not shadow lib/permissions.ts resources",
  shadowed.length === 0,
  shadowed.length ? `shadowed: ${shadowed.join(", ")}` : `${extraResources.length} extra resources`,
);
check(
  "access extras include the new staff surfaces",
  ["board", "inbox", "settings", "notifications"].every((r) => extraResources.includes(r)),
);

// 5. Customer and partner capabilities are own-scoped (products must pass ownership).
const ownEntries = [...access.matchAll(/^\s*"[a-z_]+:(?:view|edit)":\s*"own",$/gm)];
check("customer and partner capabilities are own-scoped", ownEntries.length >= 10, `${ownEntries.length} entries`);

// 6. Jobs registry: the M2 jobs are declared and none is enabled yet.
const jobs = read("src/platform/jobs.ts");
const expectedJobs = [
  "expire:payments",
  "expire:bookings",
  "expire:reservations",
  "payouts:due",
  "sla:escalate",
  "alerts:saved-search",
  "outbox:drain",
];
check("job registry declares the M2 jobs", expectedJobs.every((n) => jobs.includes(`"${n}"`)));

// Phase M2 enables four jobs; the later phases stay off until their entity exists.
const enabledBlock = jobs.match(/export const ENABLED_JOB_NAMES[\s\S]*?\];/)?.[0] ?? "";
const enabledJobs = [...enabledBlock.matchAll(/"([a-z]+:[a-z-]+)"/g)].map((m) => m[1]);
check(
  "M2 jobs are enabled and later-phase jobs are not",
  ["expire:payments", "expire:bookings", "payouts:due", "sla:escalate"].every((n) => enabledJobs.includes(n)) &&
    !["expire:reservations", "alerts:saved-search", "outbox:drain"].some((n) => enabledJobs.includes(n)),
  enabledJobs.join(", "),
);
check(
  "every enabled job has a runner registered",
  enabledJobs.length > 0 && enabledJobs.every((n) => jobs.includes(`"${n}": `)),
  `${enabledJobs.length} enabled`,
);

const workerRoute = read("src/app/api/worker/run/route.ts");
check(
  "worker route requires x-worker-secret",
  workerRoute.includes("x-worker-secret") && workerRoute.includes("WORKER_SECRET"),
);
check("worker route denies when the secret is unset", workerRoute.includes('"not_configured"'));

// 7. Live check when a server is up: the worker endpoint must not answer 200
// without the secret. Skipped (not failed) when nothing is listening.
try {
  const res = await fetch(`${BASE}/api/worker/run`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({}),
    signal: AbortSignal.timeout(4000),
  });
  check(
    "worker route refuses an unauthenticated POST",
    res.status === 403 || res.status === 404,
    `status ${res.status}`,
  );
} catch {
  check(`worker route live check skipped (no server on ${BASE})`, true);
}

for (const line of results) console.log(line);
console.log(
  failed === 0
    ? `\nAll ${results.length} seam checks passed.`
    : `\n${failed} of ${results.length} seam checks failed.`,
);
process.exit(failed === 0 ? 0 : 1);
