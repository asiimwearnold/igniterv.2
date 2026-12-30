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
  { title: "Write architecture review doc (ADR-001)", area: "devtools", phase: "p0-review", priority: "p0", notes: "docs/v3.0-architecture-review.md: written 28 Dec 2026 (as-built, target architecture, V2 register, M0-M7)" },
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

  // Marketplace build-out (docs/v3.0-architecture-review.md: V2 register + phases)
  // M0 - hygiene
  { title: "Split the uncommitted shell/board/band work into scoped commits", area: "devtools", phase: "m0-hygiene", priority: "p0", notes: "V2-25: shared types, shell/kit, board, band, docs; root PNGs to docs/assets" },
  { title: "CI: add mechanics, accounts, equipment, band smokes + pwa:check", area: "devtools", phase: "m0-hygiene", priority: "p0", notes: "V2-26: 12 to 19 suites (seams in phase S, comms in M1, worker in M2)" },
  { title: "Tag v1.0.0-rc1 on a clean tree", area: "devtools", phase: "m0-hygiene", priority: "p1", notes: "V2-25: first release marker" },

  // S - seams
  { title: "platform/access.ts: one policy table for every actor", area: "platform", phase: "s-seams", priority: "p0", notes: "V2-22, V2-29: staff, customer, partner, visitor with own/all scope; permissions.ts re-exports" },
  { title: "platform/events.ts: closed event union + emit + subscribe", area: "platform", phase: "s-seams", priority: "p0", notes: "order.confirmed, booking.completed, listing.published, payout.scheduled" },
  { title: "platform/jobs.ts + npm run worker (--once)", area: "platform", phase: "s-seams", priority: "p1", notes: "Job registry only; no job enabled yet" },
  { title: "transition() helpers for orders, bookings, listings", area: "platform", phase: "s-seams", priority: "p0", notes: "State write + ticket sync + audit + emit in one call" },
  { title: "smoke:seams: access table matches the route expectations", area: "devtools", phase: "s-seams", priority: "p1", notes: "One table feeds the nav, board and guard" },

  // M1 - comms
  { title: "Customer notification centre + status-change emails", area: "notifications", phase: "m1-comms", priority: "p0", notes: "V2-08: order, booking, mechanic job, sell request, host application transitions" },
  { title: "Saved-search match + price-drop alerts", area: "catalog", phase: "m1-comms", priority: "p1", notes: "V2-09: written by a job, shown in the account" },

  // M2 - scheduler
  { title: "Expiry sweeps: payments, bookings, reservations", area: "payments", phase: "m2-scheduler", priority: "p0", notes: "V2-20, V2-05: idempotent, --once for tests" },
  { title: "Payout due-date processing + SLA escalation", area: "payments", phase: "m2-scheduler", priority: "p1", notes: "V2-20: payout dueDate and ticket slaDueAt" },

  // M3 - money loop
  { title: "Car seller attribution: sellerKind + sellerId on CarRecord", area: "catalog", phase: "m3-money", priority: "p0", notes: "V2-01: ignite, host, third_party" },
  { title: "Reservation: 10% deposit, 48h hold, handover checklist", area: "payments", phase: "m3-money", priority: "p0", notes: "V2-03: replaces the unused car_reservation payment type" },
  { title: "Payee + LedgerEntry for every payee (seller, host, instructor)", area: "payments", phase: "m3-money", priority: "p0", notes: "V2-02: commission, payable, payout lines" },
  { title: "Receipts for mechanic jobs and enrolments", area: "payments", phase: "m3-money", priority: "p1", notes: "V2-04" },
  { title: "Delivery zones, fees and delivery state", area: "payments", phase: "m3-money", priority: "p2", notes: "V2-06: replaces the hardcoded Nakawa pickup label" },

  // M4 - portals
  { title: "Host portal: cars, bookings, earnings, statements, plan invoice", area: "accounts", phase: "m4-portals", priority: "p0", notes: "V2-14, V1-19, V1-20" },
  { title: "Seller workspace: per-listing status, inspection feedback, resubmit", area: "catalog", phase: "m4-portals", priority: "p0", notes: "V2-15, V1-15" },
  { title: "Instructor tools: Enrollment.instructorId + step sign-off", area: "accounts", phase: "m4-portals", priority: "p0", notes: "V2-13" },
  { title: "Mechanic availability toggle + job states (en route)", area: "accounts", phase: "m4-portals", priority: "p1", notes: "V2-16, V1-23" },
  { title: "Licence document uploads + review queue", area: "accounts", phase: "m4-portals", priority: "p1", notes: "V2-32" },
  { title: "Password reset (channel decision: SMS OTP or email link)", area: "accounts", phase: "m4-portals", priority: "p0", notes: "V2-11, V1-38" },

  // M5 - trust
  { title: "Verification records + badges on listings and profiles", area: "accounts", phase: "m5-trust", priority: "p1", notes: "V2-17, V2-30" },
  { title: "Verified-purchase reviews; derive ratings and jobsDone", area: "catalog", phase: "m5-trust", priority: "p1", notes: "V2-17, V1-32, V1-27" },
  { title: "Real valuation and trade-in flow (the copy promises it today)", area: "catalog", phase: "m5-trust", priority: "p2", notes: "V2-31" },

  // M6 - negotiation
  { title: "Thread + Offer model for offers and quotes", area: "catalog", phase: "m6-negotiation", priority: "p1", notes: "V2-10" },

  // M7 - ops depth
  { title: "Paged, server-filtered list endpoints", area: "platform", phase: "m7-ops", priority: "p1", notes: "V2-18" },
  { title: "On-demand listing revalidation instead of bulk generateStaticParams", area: "platform", phase: "m7-ops", priority: "p2", notes: "V2-19" },
  { title: "Inbox + global search + role landing + read-only chips", area: "ui", phase: "m7-ops", priority: "p1", notes: "V2-24, V2-28, V2-29" },
  { title: "Finance reports: GMV, take rate, payables", area: "payments", phase: "m7-ops", priority: "p2", notes: "Needs the ledger from M3" },
];
