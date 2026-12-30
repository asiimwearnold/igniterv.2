import type {
  BookingStatus,
  MechanicBookingStatus,
  OrderStatus,
  SellRequestStatus,
} from "@/lib/types";
import type { EventType } from "./events";

/**
 * Transition tables (docs/v3.0-architecture-review.md §2.3).
 *
 * One table per aggregate: from a current status, which event leads to which
 * next status. The `Record<S, ...>` shape means adding a status to a type in
 * `types.ts` fails the build until the table covers it, so a new state can never
 * be reachable by nobody or reachable from nowhere.
 *
 * The tables describe the flow that exists today (see §1.5 of the architecture
 * review). The order route is wired through them: PATCH /api/dashboard/orders
 * asks `eventForTarget` and an illegal move is a 409 before anything is written.
 *
 * Orders may skip forward: the board already offers "mark completed" on a
 * confirmed order, so `requested` and `confirmed` reach `ready` and `completed`
 * directly. What the table forbids is going backwards, re-opening a finished
 * order, or cancelling one that already completed.
 */
export type TransitionTable<S extends string> = Record<S, Partial<Record<EventType, S>>>;

export const ORDER_TRANSITIONS: TransitionTable<OrderStatus> = {
  requested: {
    "order.confirmed": "confirmed",
    "order.ready": "ready",
    "order.completed": "completed",
    "order.cancelled": "cancelled",
  },
  confirmed: {
    "order.ready": "ready",
    "order.completed": "completed",
    "order.cancelled": "cancelled",
  },
  ready: { "order.completed": "completed", "order.cancelled": "cancelled" },
  completed: {},
  cancelled: {},
};

export const BOOKING_TRANSITIONS: TransitionTable<BookingStatus> = {
  pending: { "booking.confirmed": "confirmed", "booking.cancelled": "cancelled" },
  confirmed: { "booking.started": "active", "booking.cancelled": "cancelled" },
  active: { "booking.completed": "completed" },
  completed: {},
  cancelled: {},
};

export const LISTING_TRANSITIONS: TransitionTable<SellRequestStatus> = {
  pending: { "listing.published": "published", "listing.rejected": "rejected" },
  published: { "listing.unpublished": "unpublished" },
  unpublished: { "listing.published": "published" },
  rejected: {},
  closed: {},
};

export const JOB_TRANSITIONS: TransitionTable<MechanicBookingStatus> = {
  pending: { "job.accepted": "confirmed", "job.declined": "cancelled", "job.cancelled": "cancelled" },
  confirmed: { "job.in_progress": "in_progress", "job.cancelled": "cancelled" },
  in_progress: { "job.completed": "completed", "job.cancelled": "cancelled" },
  completed: {},
  cancelled: {},
};

export class InvalidTransitionError extends Error {
  readonly from: string;
  readonly event: string;
  /** HTTP status for `apiError()`: an illegal move is a conflict, not a crash. */
  readonly status = 409;

  constructor(from: string, event: string) {
    super(`Transition "${event}" is not allowed from "${from}"`);
    this.name = "InvalidTransitionError";
    this.from = from;
    this.event = event;
  }
}

/** The status `event` leads to from `from`, or null when it is not allowed. */
export function nextStatus<S extends string>(
  table: TransitionTable<S>,
  from: S,
  event: EventType,
): S | null {
  const row = table[from];
  if (!row) return null;
  return row[event] ?? null;
}

/** Every event that is legal from `from` (used by UI action lists). */
export function allowedEvents<S extends string>(
  table: TransitionTable<S>,
  from: S,
): EventType[] {
  return Object.keys(table[from] ?? {}) as EventType[];
}

/** Every status reachable from `from` in one step, in table order. */
export function nextStatuses<S extends string>(table: TransitionTable<S>, from: S): S[] {
  const row = table[from] ?? {};
  return [...new Set(Object.values(row).filter(Boolean) as S[])];
}

/**
 * The event that moves `from` to `to`, or null when the table forbids it.
 * Routes that receive a target status (PATCH bodies, selects) ask this instead
 * of naming an event themselves.
 */
export function eventForTarget<S extends string>(
  table: TransitionTable<S>,
  from: S,
  to: S,
): EventType | null {
  const row = table[from] ?? {};
  for (const [event, target] of Object.entries(row) as [EventType, S][]) {
    if (target === to) return event;
  }
  return null;
}

/**
 * Apply one transition: check the table, write the new status through `apply`,
 * then run `onApplied` (audit, event emit, subscribers). `apply` is the only
 * place that writes, so an illegal transition can never reach the store.
 */
export async function transition<S extends string, T>(args: {
  table: TransitionTable<S>;
  from: S;
  event: EventType;
  apply: (to: S) => Promise<T>;
  onApplied?: (result: { to: S; entity: T; event: EventType }) => void | Promise<void>;
}): Promise<{ to: S; entity: T }> {
  const to = nextStatus(args.table, args.from, args.event);
  if (!to) throw new InvalidTransitionError(args.from, args.event);
  const entity = await args.apply(to);
  if (args.onApplied) await args.onApplied({ to, entity, event: args.event });
  return { to, entity };
}
