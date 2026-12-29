#!/usr/bin/env node
/**
 * Worker entrypoint (skeleton): asks the running app to run its due jobs.
 *
 * The dashboard has no in-process scheduler, so time-based work (payment and
 * booking expiry, payout due dates, SLA escalation, saved-search alerts) runs
 * from a separate process that calls `POST /api/worker/run` with the
 * `x-worker-secret` header. See docs/v3.0-architecture-review.md §2.3 and
 * §5 (phases M2, S).
 *
 * Usage:
 *   npm run worker                      # run every job whose interval elapsed
 *   npm run worker -- --job expire:bookings
 *   npm run worker -- --list            # print the registry
 *
 * Env: WORKER_SECRET (required, the route 404s without it),
 *      BASE or SMOKE_BASE (default http://localhost:3000).
 */
const BASE = (
  process.env.BASE ??
  process.env.SMOKE_BASE ??
  process.env.NEXT_PUBLIC_APP_URL ??
  "http://localhost:3000"
).replace(/\/$/, "");

const secret = process.env.WORKER_SECRET;
if (!secret) {
  console.log("worker: WORKER_SECRET is not set, so /api/worker/run is disabled. Nothing to do.");
  process.exit(0);
}

const args = process.argv.slice(2);
const jobFlag = args.indexOf("--job");
const job = jobFlag >= 0 ? args[jobFlag + 1] : undefined;
const listOnly = args.includes("--list");

async function call(method, body) {
  const res = await fetch(`${BASE}/api/worker/run`, {
    method,
    headers: { "x-worker-secret": secret, ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`worker request failed: ${res.status} ${JSON.stringify(json)}`);
  }
  return json;
}

try {
  if (listOnly) {
    const { jobs } = await call("GET");
    for (const j of jobs) {
      console.log(
        `${j.enabled ? "enabled " : "disabled"}  ${j.name.padEnd(22)} every ${Math.round(j.intervalMs / 60000)}m  ${j.description}`,
      );
    }
    process.exit(0);
  }

  const result = await call("POST", job ? { job } : {});
  if (!result.ran?.length) {
    console.log("worker: no job is due (or every job is disabled).");
    process.exit(0);
  }
  for (const run of result.ran) {
    console.log(`worker: ${run.name} processed ${run.processed}${run.detail ? ` (${run.detail})` : ""}`);
  }
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
