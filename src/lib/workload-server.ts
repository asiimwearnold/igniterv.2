import { getAuditEntries } from "./audit";
import { can, type Resource } from "./permissions";
import type { AgentRole, AuditEntry } from "./types";
import {
  WORK_QUEUES,
  dayStart,
  sumCounters,
  workCapacity,
  workZone,
  type Workload,
  type WorkloadQueueCounts,
} from "./workload";

/** Audit writes that take an item off a waiting list, keyed by `entry.entity`. */
type ClearRule = { resource: Resource; prefix: string; verbs: string[] };

const CLEAR_RULES: Record<string, ClearRule> = {
  // Submissions log as `ticket.<status>`.
  submission: { resource: "leads", prefix: "ticket", verbs: ["contacted", "qualified", "closed"] },
  sell_request: { resource: "sell_requests", prefix: "sell_request", verbs: ["publish", "reject", "close"] },
  host_application: { resource: "hosts", prefix: "host", verbs: ["approve", "reject"] },
  provider: { resource: "partners", prefix: "provider", verbs: ["approve", "reject"] },
  booking: { resource: "bookings", prefix: "booking", verbs: ["confirmed", "completed", "cancelled"] },
  mechanic_booking: {
    resource: "mechanic_bookings",
    prefix: "mechanic_booking",
    verbs: ["confirmed", "completed", "cancelled"],
  },
  // Licences log as `license.<stage>`.
  license: { resource: "licences", prefix: "license", verbs: ["license_issued", "rejected"] },
  order: { resource: "orders", prefix: "order", verbs: ["completed", "cancelled"] },
};

const AUDIT_WINDOW = 500;

/** Items that entered the visible queues since `sinceMs` (records are already role-scoped). */
export function countArrivedToday(
  records: { createdAt: string }[],
  sinceMs: number,
): number {
  let arrived = 0;
  for (const record of records) {
    const at = new Date(record.createdAt).getTime();
    if (Number.isFinite(at) && at >= sinceMs) arrived += 1;
  }
  return arrived;
}

/**
 * Items the team moved out of a waiting list since `sinceMs`. Only counts
 * entities the role can see, so a sales agent's arrow reflects the lead inbox
 * and ops' arrow reflects the review and fulfilment queues.
 */
export function countClearedToday(
  entries: AuditEntry[],
  role: AgentRole,
  sinceMs: number,
): number {
  let cleared = 0;
  for (const entry of entries) {
    const at = new Date(entry.at).getTime();
    if (!Number.isFinite(at) || at < sinceMs) continue;
    const rule = CLEAR_RULES[entry.entity];
    if (!rule || !can(role, rule.resource, "view")) continue;
    if (!entry.action.startsWith(`${rule.prefix}.`)) continue;
    const verb = entry.action.slice(rule.prefix.length + 1);
    if (rule.verbs.includes(verb)) cleared += 1;
  }
  return cleared;
}

export type WorkloadInput = {
  role: AgentRole;
  counters: WorkloadQueueCounts;
  /** Every queue array the Today route already loaded, role-scoped. */
  arrivedSources: { createdAt: string }[];
  now?: Date;
};

export async function buildWorkload({
  role,
  counters,
  arrivedSources,
  now = new Date(),
}: WorkloadInput): Promise<Workload> {
  const sinceMs = dayStart(now).getTime();
  const open = sumCounters(counters);
  const capacity = workCapacity(role, open);
  const load = Math.min(1, open / capacity);
  const arrivedToday = countArrivedToday(arrivedSources, sinceMs);

  let clearedToday = 0;
  try {
    clearedToday = countClearedToday(await getAuditEntries(AUDIT_WINDOW), role, sinceMs);
  } catch {
    // The audit trail only feeds the flow arrow; Today must load without it.
  }

  return {
    open,
    capacity,
    load,
    zone: workZone(load),
    arrivedToday,
    clearedToday,
    netToday: arrivedToday - clearedToday,
    lines: WORK_QUEUES.map((queue) => ({ ...queue, count: counters[queue.key] ?? 0 })),
  };
}
