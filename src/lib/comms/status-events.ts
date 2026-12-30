import type {
  BookingStatus,
  HostApplicationStatus,
  MechanicBookingStatus,
  OrderStatus,
  SellRequestStatus,
} from "@/lib/types";
import type { CustomerEntityType, EventType } from "@/platform/events";
import { publishCustomerEvent } from "./subscribers";

/**
 * Status to event maps (phase M1).
 *
 * A route that changes a record's status calls `publishStatusChange` with the
 * previous and the new status; this module decides whether that is a
 * customer-facing event and emits it. Keeping the mapping here means a new
 * status (or a new queue) is one line, and no route hard-codes event names.
 *
 * These tables name events; they do not enforce which transitions are legal.
 * `platform/transitions.ts` holds the legal tables, and enforcement turns on
 * once the panels stop offering illegal statuses (see the architecture review
 * §2.3).
 */
const ORDER: Partial<Record<OrderStatus, EventType>> = {
  confirmed: "order.confirmed",
  ready: "order.ready",
  completed: "order.completed",
  cancelled: "order.cancelled",
};

const BOOKING: Partial<Record<BookingStatus, EventType>> = {
  confirmed: "booking.confirmed",
  active: "booking.started",
  completed: "booking.completed",
  cancelled: "booking.cancelled",
};

const JOB: Partial<Record<MechanicBookingStatus, EventType>> = {
  confirmed: "job.accepted",
  in_progress: "job.in_progress",
  completed: "job.completed",
  cancelled: "job.cancelled",
};

const LISTING: Partial<Record<SellRequestStatus, EventType>> = {
  published: "listing.published",
  rejected: "listing.rejected",
  unpublished: "listing.unpublished",
};

const HOST: Partial<Record<HostApplicationStatus, EventType>> = {
  approved: "host.approved",
  rejected: "host.rejected",
};

const BY_ENTITY: Record<CustomerEntityType, Partial<Record<string, EventType>>> = {
  order: ORDER,
  booking: BOOKING,
  job: JOB,
  listing: LISTING,
  host: HOST,
};

/**
 * Publish the event that a status change implies, if there is one. Returns the
 * event type, or null when the change is not customer-facing or the status did
 * not actually change (re-clicking the same status must not notify twice).
 */
export async function publishStatusChange(input: {
  entityType: CustomerEntityType;
  entityId: string;
  from: string;
  to: string;
  actorId?: string;
  meta?: Record<string, string>;
}): Promise<EventType | null> {
  if (input.from === input.to) return null;
  const type = BY_ENTITY[input.entityType]?.[input.to];
  if (!type) return null;
  await publishCustomerEvent({
    type,
    entityType: input.entityType,
    entityId: input.entityId,
    actorId: input.actorId,
    meta: input.meta,
  });
  return type;
}
