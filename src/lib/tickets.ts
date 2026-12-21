import { updateSubmissionByMeta } from "./store";
import type {
  BookingStatus,
  MechanicBookingStatus,
  OrderStatus,
  SubmissionStatus,
} from "./types";

export type TicketMetaKey =
  | "sellRequestId"
  | "hostApplicationId"
  | "providerId"
  | "orderId"
  | "bookingId"
  | "mechanicBookingId";

/** Sync the Leads ticket tied to an entity (matched by its metadata key). */
export async function syncTicket(
  metaKey: TicketMetaKey,
  entityId: string,
  status: SubmissionStatus,
  note?: string,
): Promise<void> {
  try {
    await updateSubmissionByMeta(metaKey, entityId, { status, note });
  } catch (err) {
    console.error("[tickets] Failed to sync ticket:", err);
  }
}

/** Mapping helpers: panel entity status → Leads ticket status. */
export function ticketStatusForOrder(status: OrderStatus): SubmissionStatus {
  if (status === "completed") return "qualified";
  if (status === "cancelled") return "closed";
  return status === "requested" ? "new" : "contacted";
}

export function ticketStatusForBooking(status: BookingStatus): SubmissionStatus {
  if (status === "completed") return "qualified";
  if (status === "cancelled") return "closed";
  return status === "pending" ? "new" : "contacted";
}

export function ticketStatusForMechanicBooking(
  status: MechanicBookingStatus,
): SubmissionStatus {
  if (status === "completed") return "qualified";
  if (status === "cancelled") return "closed";
  return status === "pending" ? "new" : "contacted";
}
