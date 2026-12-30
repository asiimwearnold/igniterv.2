import { logAudit } from "@/lib/audit";
import { getBookings, updateBookingStatus } from "@/lib/bookings-store";
import { publishStatusChange } from "@/lib/comms/status-events";
import { getPaymentForEntity } from "@/lib/payments-store";
import { applyPaymentEvent } from "@/lib/payments-service";
import { syncTicket, ticketStatusForBooking } from "@/lib/tickets";

/**
 * expire:bookings (phase M2, findings V2-11 and V2-20).
 *
 * A pending booking is a hold waiting for payment. Until this sweep existed a
 * pending booking sat "pending" forever: nobody was told, the customer's
 * payment stayed open and the dashboard kept the row.
 *
 * A hold older than `BOOKING_HOLD_HOURS` (default 12, per the v1.0 SLA table
 * "payment within 12h or auto-expire") is cancelled, its pending payment is
 * expired and the customer is notified through the normal booking.cancelled
 * event. Idempotent: a booking already cancelled is skipped.
 */
export const BOOKING_HOLD_HOURS = Number(process.env.BOOKING_HOLD_HOURS ?? 12);

export async function expireBookings(
  now: Date,
): Promise<{ processed: number; detail?: string }> {
  const cutoff = now.getTime() - BOOKING_HOLD_HOURS * 3_600_000;
  const bookings = await getBookings();
  const stale = bookings.filter(
    (b) => b.status === "pending" && new Date(b.createdAt).getTime() < cutoff,
  );

  let processed = 0;
  for (const booking of stale) {
    const updated = await updateBookingStatus(booking.id, "cancelled");
    if (!updated) continue;

    const payment = await getPaymentForEntity("booking", booking.id);
    if (payment && payment.status === "pending") {
      await applyPaymentEvent({ type: "expired", paymentId: payment.id }, null).catch((err) =>
        console.error("[jobs] expire:bookings payment expiry failed:", err),
      );
    }

    await syncTicket(
      "bookingId",
      booking.id,
      ticketStatusForBooking("cancelled"),
      `Hold expired: no payment within ${BOOKING_HOLD_HOURS}h`,
    ).catch((err) => console.error("[jobs] expire:bookings ticket sync failed:", err));

    await logAudit(null, "booking.expired", "booking", booking.id, {
      holdHours: String(BOOKING_HOLD_HOURS),
      createdAt: booking.createdAt,
    }).catch((err) => console.error("[jobs] expire:bookings audit failed:", err));

    await publishStatusChange({
      entityType: "booking",
      entityId: booking.id,
      from: "pending",
      to: "cancelled",
      meta: { note: `The ${BOOKING_HOLD_HOURS}-hour payment window closed` },
    }).catch((err) => console.error("[jobs] expire:bookings notification failed:", err));

    processed += 1;
  }

  return {
    processed,
    detail: processed ? `cancelled ${processed} unpaid hold(s)` : undefined,
  };
}
