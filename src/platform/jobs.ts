import { expireBookings } from "@/lib/jobs/expire-bookings";
import { expirePayments } from "@/lib/jobs/expire-payments";
import { payoutsDue } from "@/lib/jobs/payouts-due";
import { slaEscalate } from "@/lib/jobs/sla-escalate";

/**
 * Background jobs (docs/v3.0-architecture-review.md §2.3, phase M2).
 *
 * The app had no scheduler: payment and booking expiry were only evaluated when
 * somebody happened to read the record, payout due dates were never processed and
 * SLA timers were impossible (finding V2-20). This registry is the runner; the
 * implementations live in `src/lib/jobs/`. Every job is named, idempotent and
 * runnable on its own, so a test can call `runJob("expire:bookings")` without
 * waiting for a clock.
 *
 * `ENABLED_JOB_NAMES` is the single list of what actually runs. Everything else
 * in `JOB_NAMES` is declared and documented but stays disabled until its phase
 * exists (reservations need the Reservation entity in M3, saved-search alerts
 * need the alert model in M5, the outbox needs the queue).
 *
 * Entrypoints: `POST /api/worker/run` (guarded by WORKER_SECRET) and
 * `npm run worker` (cron, a container sidecar, or a manual run).
 */

export const JOB_NAMES = [
  "expire:payments",
  "expire:bookings",
  "expire:reservations",
  "payouts:due",
  "sla:escalate",
  "alerts:saved-search",
  "outbox:drain",
] as const;

export type JobName = (typeof JOB_NAMES)[number];

export type JobResult = {
  processed: number;
  detail?: string;
};

export type JobDef = {
  name: JobName;
  /** How often the worker should run it. */
  intervalMs: number;
  description: string;
  enabled: boolean;
  run: (now: Date) => Promise<JobResult>;
};

export type JobView = Omit<JobDef, "run"> & { lastRunAt?: string };

const MINUTE = 60_000;

/** Jobs that actually run today (phase M2). */
export const ENABLED_JOB_NAMES: JobName[] = [
  "expire:payments",
  "expire:bookings",
  "payouts:due",
  "sla:escalate",
];

type JobRunner = (now: Date) => Promise<JobResult>;

const RUNNERS: Partial<Record<JobName, JobRunner>> = {
  "expire:payments": expirePayments,
  "expire:bookings": expireBookings,
  "payouts:due": payoutsDue,
  "sla:escalate": slaEscalate,
};

const JOB_META: Record<JobName, { intervalMs: number; description: string }> = {
  "expire:payments": {
    intervalMs: 5 * MINUTE,
    description: "Expire payments past their deadline (V2-20)",
  },
  "expire:bookings": {
    intervalMs: 5 * MINUTE,
    description: "Cancel unpaid pending holds and expire their payments (V2-11)",
  },
  "expire:reservations": {
    intervalMs: 5 * MINUTE,
    description: "Release car reservation holds older than 48 hours (needs M3)",
  },
  "payouts:due": {
    intervalMs: 30 * MINUTE,
    description: "Flag vendor payouts whose dueDate has arrived (V2-20)",
  },
  "sla:escalate": {
    intervalMs: 10 * MINUTE,
    description: "Escalate new tickets past their first-contact SLA (V2-20)",
  },
  "alerts:saved-search": {
    intervalMs: 60 * MINUTE,
    description: "Match saved searches and write alert rows (needs M5)",
  },
  "outbox:drain": {
    intervalMs: MINUTE,
    description: "Deliver queued notifications from the outbox (needs the outbox)",
  },
};

function buildDef(name: JobName): JobDef {
  const meta = JOB_META[name];
  const runner = RUNNERS[name];
  const enabled = Boolean(runner) && ENABLED_JOB_NAMES.includes(name);
  return {
    name,
    intervalMs: meta.intervalMs,
    description: meta.description,
    enabled,
    // A disabled job still has a callable runner so `--job` never throws.
    run: runner ?? (async () => ({ processed: 0, detail: "not implemented yet" })),
  };
}

const registry = new Map<JobName, JobDef>();
const lastRun = new Map<JobName, number>();

function registerBuiltins(): void {
  for (const name of JOB_NAMES) registry.set(name, buildDef(name));
}

registerBuiltins();

/** Replace or add a job definition (tests, and when a job goes live). */
export function registerJob(def: JobDef): void {
  registry.set(def.name, def);
}

export function listJobs(): JobView[] {
  return JOB_NAMES.map((name) => {
    const def = registry.get(name)!;
    const at = lastRun.get(name);
    return {
      name: def.name,
      intervalMs: def.intervalMs,
      description: def.description,
      enabled: def.enabled,
      lastRunAt: at ? new Date(at).toISOString() : undefined,
    };
  });
}

export function isJobName(value: string): value is JobName {
  return (JOB_NAMES as readonly string[]).includes(value);
}

export async function runJob(
  name: JobName,
  now: Date = new Date(),
): Promise<JobResult & { name: JobName; ranAt: string }> {
  const def = registry.get(name);
  if (!def) throw new Error(`Unknown job: ${name}`);
  if (!def.enabled) {
    return { name, processed: 0, detail: "disabled", ranAt: now.toISOString() };
  }
  const result = await def.run(now);
  lastRun.set(name, now.getTime());
  return { name, ...result, ranAt: now.toISOString() };
}

/** Enabled jobs whose interval has elapsed since their last run. */
export async function runDueJobs(
  now: Date = new Date(),
): Promise<Array<JobResult & { name: JobName; ranAt: string }>> {
  const out: Array<JobResult & { name: JobName; ranAt: string }> = [];
  for (const name of JOB_NAMES) {
    const def = registry.get(name)!;
    if (!def.enabled) continue;
    const at = lastRun.get(name);
    if (at && now.getTime() - at < def.intervalMs) continue;
    out.push(await runJob(name, now));
  }
  return out;
}

/** Test hook: forget when each job last ran. */
export function resetJobRuns(): void {
  lastRun.clear();
}

/** Restore the built-in definitions after a test registered its own. */
export function restoreBuiltins(): void {
  registry.clear();
  registerBuiltins();
}
