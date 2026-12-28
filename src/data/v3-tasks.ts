import type { DevTaskArea, DevTaskPhase, DevTaskPriority } from "@/lib/dev-tasks";

/**
 * Seed for the developer task board: the v3.0 architecture plan broken into
 * verifiable units (docs/v3.0-architecture-review.md, ADR-001). The store
 * seeds these once on first read, so the board starts populated and the plan
 * is trackable from day one.
 */
export type DevTaskSeed = {
  title: string;
  area: DevTaskArea;
  phase: DevTaskPhase;
  priority: DevTaskPriority;
  notes?: string;
};

export const V3_TASKS: DevTaskSeed[] = [
  // P0 — review
  { title: "Write architecture review doc (ADR-001)", area: "devtools", phase: "p0-review", priority: "p0", notes: "docs/v3.0-architecture-review.md: baseline + findings + trigger list" },
  { title: "Topology + process inventory", area: "platform", phase: "p0-review", priority: "p1", notes: "Map each feature to its execution context (request vs out-of-band)" },
  { title: "Latency baseline harness", area: "platform", phase: "p0-review", priority: "p1", notes: "scripts/bench-api.mjs against today/notifications/calls/trips/overview" },
  { title: "Hot-path census (poll QPS per feature)", area: "calls", phase: "p0-review", priority: "p1", notes: "3s incoming poll, 1s signal poll, 30s bell poll" },
  { title: "Failure-isolation experiment", area: "platform", phase: "p0-review", priority: "p2", notes: "Inject a slow Traccar / SMTP and record which unrelated pages slow down" },

  // P1 — boundaries, no topology change
  { title: "Fix mock telemetry generator (O(1) read)", area: "tracking", phase: "p1-boundaries", priority: "p0", notes: "Anchor window to last 200 samples instead of regenerating from trip start" },
  { title: "Define module ports (calls, telemetry, notifications, payments)", area: "platform", phase: "p1-boundaries", priority: "p0", notes: "Copy the TelemetryProvider adapter pattern" },
  { title: "Worker entrypoint skeleton", area: "platform", phase: "p1-boundaries", priority: "p1", notes: "Same codebase, second process; no behaviour change yet" },

  // P2 — off-band work
  { title: "Telemetry collector (Traccar socket -> table)", area: "tracking", phase: "p2-worker", priority: "p0", notes: "Read API never calls Traccar synchronously; p95 < 50ms with Traccar down" },
  { title: "Notification outbox + worker (email/whatsapp/push)", area: "notifications", phase: "p2-worker", priority: "p0", notes: "Third-party latency leaves the request path; idempotency keys" },
  { title: "Expiry sweep scheduler", area: "payments", phase: "p2-worker", priority: "p0", notes: "First scheduler in the app; dated fixture swept on schedule" },

  // P3 — realtime gateway
  { title: "WebSocket signalling gateway + presence", area: "calls", phase: "p3-realtime", priority: "p0", notes: "Idle client drops to 0 req/min; HTTP routes kept as fallback behind a rollback flag" },
  { title: "Ephemeral TURN credentials (drop NEXT_PUBLIC_TURN_*)", area: "calls", phase: "p3-realtime", priority: "p0", notes: "10-min creds minted per call; rotation without rebuild" },
  { title: "Web Push ringing (app closed)", area: "notifications", phase: "p3-realtime", priority: "p1", notes: "Push arrives within 2s with app closed (docs/in-app-calling.md §2)" },

  // P4 — scale out
  { title: "Move session/rate-limit/stock queue off in-process Maps", area: "platform", phase: "p4-scale", priority: "p1", notes: "Two instances behind a proxy pass smoke:stock" },
  { title: "Two-instance soak + full smoke", area: "platform", phase: "p4-scale", priority: "p2", notes: "Re-run the P0 failure-isolation experiment" },

  // P5 — this board
  { title: "Dev task board page", area: "devtools", phase: "p5-board", priority: "p0", notes: "/dashboard/tasks; complete a task and it clears from the board" },
  { title: "CI: run smoke:tasks + close suite parity gap", area: "devtools", phase: "p5-board", priority: "p1", notes: "Add the 4 suites CI does not run today" },
];
