/**
 * Domain events (docs/v3.0-architecture-review.md §2.3).
 *
 * Transitions emit an event; subscribers do the side effects (ticket sync,
 * customer notification, payout accrual, alert matching). The event names are a
 * closed union so a subscriber cannot listen for a name nobody emits, and an
 * emitter cannot invent a name nobody handles.
 *
 * Today the bus is in-process. When the outbox worker lands (phase M1/M2) the
 * same events are written to `outbox.json` inside `emit` and drained by the
 * worker, which is what makes multi-instance delivery safe.
 */

export const EVENT_TYPES = [
  "order.created",
  "order.confirmed",
  "order.ready",
  "order.completed",
  "order.cancelled",
  "booking.created",
  "booking.confirmed",
  "booking.started",
  "booking.completed",
  "booking.cancelled",
  "listing.published",
  "listing.rejected",
  "listing.unpublished",
  "host.approved",
  "host.rejected",
  "provider.approved",
  "provider.rejected",
  "job.created",
  "job.assigned",
  "job.accepted",
  "job.declined",
  "job.en_route",
  "job.in_progress",
  "job.completed",
  "job.cancelled",
  "payment.created",
  "payment.paid",
  "payment.failed",
  "payment.refunded",
  "payout.scheduled",
  "payout.approved",
  "payout.paid",
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

/** Aggregates a customer can be notified about. */
export type CustomerEntityType = "order" | "booking" | "job" | "listing" | "host";

export type PlatformEvent = {
  type: EventType;
  /** ISO timestamp of the transition (passed in so tests are deterministic). */
  at: string;
  /** The record the event is about (order id, booking id, listing id, ...). */
  entityId: string;
  /** Which store `entityId` lives in; needed to resolve the recipient. */
  entityType?: CustomerEntityType;
  /** Staff member or actor id that caused the transition, when there is one. */
  actorId?: string;
  /** Free-form facts for templates and audit lines (amount, reason, ...). */
  meta?: Record<string, string>;
};

export type EventHandler = (event: PlatformEvent) => void | Promise<void>;

const handlers = new Map<EventType, EventHandler[]>();

/** Register a handler for one event type. Returns an unsubscribe function. */
export function subscribe(type: EventType, handler: EventHandler): () => void {
  const list = handlers.get(type) ?? [];
  list.push(handler);
  handlers.set(type, list);
  return () => {
    const current = handlers.get(type) ?? [];
    const next = current.filter((h) => h !== handler);
    if (next.length) handlers.set(type, next);
    else handlers.delete(type);
  };
}

/**
 * Deliver `event` to every handler. Handlers run in registration order; a
 * failing handler is logged and does not stop the others, because a notification
 * failure must never roll back a state change that already happened.
 */
export async function emit(event: PlatformEvent): Promise<{ delivered: number; failed: number }> {
  const list = handlers.get(event.type) ?? [];
  let delivered = 0;
  let failed = 0;
  for (const handler of list) {
    try {
      await handler(event);
      delivered += 1;
    } catch (err) {
      failed += 1;
      console.error(`[events] handler failed for ${event.type}:`, err);
    }
  }
  return { delivered, failed };
}

export function handlerCount(type?: EventType): number {
  if (type) return (handlers.get(type) ?? []).length;
  let total = 0;
  for (const list of handlers.values()) total += list.length;
  return total;
}

/** Test hook: drop every registered handler. */
export function resetHandlers(): void {
  handlers.clear();
}

export function isEventType(value: string): value is EventType {
  return (EVENT_TYPES as readonly string[]).includes(value);
}
