/**
 * Background jobs (docs/v3.0-architecture-review.md §2.3, phase M2).
 *
 * The app has no scheduler today: payment and booking expiry are evaluated when
 * somebody happens to read the record, payout due dates are never processed and
 * SLA timers are impossible (finding V2-20). This registry is the skeleton those
 * jobs plug into. Every job is named, idempotent and runnable on its own, so a
 * test can call `runJob("expire:bookings")` without waiting for a clock.
 *
 * All jobs start disabled: registering them changes no behaviour until phase M2
 * implements and enables one. `POST /api/worker/run` (guarded by WORKER_SECRET)
 * and `npm run worker` are the two entrypoints.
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

function disabled(name: JobName, intervalMs: number, description: string): JobDef {
  return {
    name,
    intervalMs,
    description,
    enabled: false,
    run: async () => ({ processed: 0, detail: "not implemented yet (phase M2)" }),
  };
}

const registry = new Map<JobName, JobDef>();
const lastRun = new Map<JobName, number>();

function registerBuiltins(): void {
  const defs: JobDef[] = [
    disabled("expire:payments", 5 * MINUTE, "Expire payments past their deadline (V2-20)"),
    disabled("expire:bookings", 5 * MINUTE, "Expire pending rental bookings that never confirmed"),
    disabled("expire:reservations", 5 * MINUTE, "Release vehicle holds older than 48 hours (V2-03)"),
    disabled("payouts:due", 60 * MINUTE, "Process payouts whose dueDate has arrived (V2-02)"),
    disabled("sla:escalate", 5 * MINUTE, "Escalate tickets past slaDueAt (V2-20)"),
    disabled("alerts:saved-search", 60 * MINUTE, "Match saved searches and write alert rows (V2-09)"),
    disabled("outbox:drain", MINUTE, "Deliver queued notifications (M1 outbox)"),
  ];
  for (const def of defs) registry.set(def.name, def);
}

registerBuiltins();

/** Replace or add a job definition (tests, and M2 when a job goes live). */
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

/** Restore the built-in (disabled) definitions after a test registered its own. */
export function restoreBuiltins(): void {
  registry.clear();
  registerBuiltins();
}
