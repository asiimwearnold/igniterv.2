import type { AgentRole } from "./types";

/**
 * The header workload gauge reads two numbers, like a car instrument cluster:
 *
 *   needle: open items waiting in the agent's queues, against a role redline
 *   arrow:  today's flow, items that arrived minus items that were cleared
 *
 * Everything here is pure so the API route and the client gauge share one
 * definition (server-only `fs` reads live in `workload-server.ts`).
 */

export type WorkloadZone = "calm" | "normal" | "busy" | "backed_up";

export type WorkTrend = "rising" | "falling" | "steady";

export type WorkloadQueueKey =
  | "awaitingContact"
  | "pendingReviews"
  | "bookingsToConfirm"
  | "licensesInProgress";

export type WorkloadQueueCounts = Record<WorkloadQueueKey, number>;

export type WorkloadLine = {
  key: WorkloadQueueKey;
  label: string;
  count: number;
  href: string;
};

export type Workload = {
  /** Items waiting in the agent's queues (the needle). */
  open: number;
  /** Redline for this role: never below 10, raised in tens once work exceeds it. */
  capacity: number;
  /** open / capacity, clamped 0..1 (the needle angle). */
  load: number;
  zone: WorkloadZone;
  /** Records that entered the agent's visible queues since local midnight. */
  arrivedToday: number;
  /** Queue items taken off a waiting list since local midnight (from the audit log). */
  clearedToday: number;
  /** arrivedToday - clearedToday: positive is piling up, negative is draining. */
  netToday: number;
  lines: WorkloadLine[];
};

/** The queues the needle counts, in the same order Today's KPI strip shows them. */
export const WORK_QUEUES: { key: WorkloadQueueKey; label: string; href: string }[] = [
  { key: "awaitingContact", label: "Awaiting contact", href: "/dashboard/leads?view=new" },
  { key: "pendingReviews", label: "Pending reviews", href: "/dashboard/sell-requests" },
  { key: "bookingsToConfirm", label: "Bookings to confirm", href: "/dashboard/bookings" },
  { key: "licensesInProgress", label: "Licenses in progress", href: "/dashboard/licenses" },
];

/**
 * Open items at which each role's desk reads "backed up". Sales sees only
 * their leads, so their redline is lower than admin's whole-company view.
 */
export const WORKLOAD_CAPACITY: Record<AgentRole, number> = {
  admin: 30,
  ops_agent: 25,
  sales_agent: 15,
};

export const WORKLOAD_ZONE_LABELS: Record<WorkloadZone, string> = {
  calm: "Light",
  normal: "Normal",
  busy: "Busy",
  backed_up: "Backed up",
};

/** Local midnight for "today" so every caller agrees on where the day starts. */
export function dayStart(now: Date): Date {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  return start;
}

export function sumCounters(counters: WorkloadQueueCounts): number {
  return WORK_QUEUES.reduce((total, queue) => total + (counters[queue.key] ?? 0), 0);
}

/** The redline for this role, widened in tens only once the desk is over it. */
export function workCapacity(role: AgentRole, open: number): number {
  const base = WORKLOAD_CAPACITY[role] ?? 30;
  if (open <= base) return base;
  return Math.ceil(open / 10) * 10;
}

export function workZone(load: number): WorkloadZone {
  if (load >= 0.9) return "backed_up";
  if (load >= 0.7) return "busy";
  if (load >= 0.4) return "normal";
  return "calm";
}

export function workTrend(netToday: number): WorkTrend {
  if (netToday > 0) return "rising";
  if (netToday < 0) return "falling";
  return "steady";
}

/** One sentence for the trigger button and the dial (screen readers, tooltips). */
export function describeWorkload(workload: Workload | null): string {
  if (!workload) return "Workload loading";
  if (workload.open === 0) return "Workload light: nothing waiting";
  const zone = WORKLOAD_ZONE_LABELS[workload.zone].toLowerCase();
  const flow =
    workload.netToday > 0
      ? `${workload.netToday} more arrived than cleared today`
      : workload.netToday < 0
        ? `${Math.abs(workload.netToday)} more cleared than arrived today`
        : "steady today";
  return `Workload ${zone}: ${workload.open} open against a ${workload.capacity} redline, ${flow}`;
}
