/**
 * Developer task board: types + pure helpers (client-safe, no fs/db imports).
 * The persistence lives in `dev-tasks-store.ts`; the board UI in
 * `components/dashboard/TaskBoard.tsx`.
 *
 * The board is internal tooling for tracking the v3.0 architecture work
 * (and ad-hoc dev tasks). It is hidden unless dev tools are enabled: see
 * `devToolsEnabled()`.
 */

export type DevTaskStatus = "backlog" | "in_progress" | "blocked" | "done";

export type DevTaskArea =
  | "calls"
  | "tracking"
  | "notifications"
  | "payments"
  | "platform"
  | "ui"
  | "devtools"
  | "catalog"
  | "accounts";

export type DevTaskPhase =
  | "p0-review"
  | "p1-boundaries"
  | "p2-worker"
  | "p3-realtime"
  | "p4-scale"
  | "p5-board"
  | "m0-hygiene"
  | "s-seams"
  | "m1-comms"
  | "m2-scheduler"
  | "m3-money"
  | "m4-portals"
  | "m5-trust"
  | "m6-negotiation"
  | "m7-ops"
  | "misc";

export type DevTaskPriority = "p0" | "p1" | "p2";

export type DevTask = {
  id: string;
  title: string;
  area: DevTaskArea;
  phase: DevTaskPhase;
  status: DevTaskStatus;
  priority: DevTaskPriority;
  owner?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  completedBy?: { id: string; name: string };
};

export const DEV_STATUS_LABELS: Record<DevTaskStatus, string> = {
  backlog: "Backlog",
  in_progress: "In progress",
  blocked: "Blocked",
  done: "Done",
};

export const DEV_AREA_LABELS: Record<DevTaskArea, string> = {
  calls: "Calls",
  tracking: "Tracking",
  notifications: "Notifications",
  payments: "Payments",
  platform: "Platform",
  ui: "UI",
  devtools: "Dev tools",
  catalog: "Catalog",
  accounts: "Accounts",
};

export const DEV_PHASE_LABELS: Record<DevTaskPhase, string> = {
  "p0-review": "P0 Review",
  "p1-boundaries": "P1 Boundaries",
  "p2-worker": "P2 Worker",
  "p3-realtime": "P3 Realtime",
  "p4-scale": "P4 Scale-out",
  "p5-board": "P5 Board",
  "m0-hygiene": "M0 Hygiene",
  "s-seams": "S Seams",
  "m1-comms": "M1 Comms",
  "m2-scheduler": "M2 Scheduler",
  "m3-money": "M3 Money loop",
  "m4-portals": "M4 Portals",
  "m5-trust": "M5 Trust",
  "m6-negotiation": "M6 Negotiation",
  "m7-ops": "M7 Ops depth",
  misc: "Misc",
};

export const DEV_PRIORITY_LABELS: Record<DevTaskPriority, string> = {
  p0: "P0",
  p1: "P1",
  p2: "P2",
};

/** The three board columns, in order. "done" never appears on the board. */
export const BOARD_STATUSES: Exclude<DevTaskStatus, "done">[] = [
  "backlog",
  "in_progress",
  "blocked",
];

/**
 * Developer-only surfaces are enabled in non-production builds, and can be
 * forced on in production with ALLOW_DEV_BOARD=1 (used by CI so the smoke
 * suite can exercise the board against a production build).
 */
export function devToolsEnabled(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.ALLOW_DEV_BOARD === "1";
}
