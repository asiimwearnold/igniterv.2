import { NextResponse } from "next/server";
import {
  BookingConflictError,
  getBookingById,
  getBookings,
  updateBookingStatus,
} from "@/lib/bookings-store";
import { publishStatusChange } from "@/lib/comms/status-events";
import { requirePermission } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { getPaymentForEntity } from "@/lib/payments-store";
import { applyPaymentEvent } from "@/lib/payments-service";
import { syncTicket, ticketStatusForBooking } from "@/lib/tickets";
import { bookingStatusSchema } from "@/lib/validation";

export async function GET() {
  try {
    await requirePermission("bookings", "view");
    return NextResponse.json(await getBookings());
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const agent = await requirePermission("bookings", "edit");
    const body = await request.json();
    const parsed = bookingStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    try {
      const before = await getBookingById(parsed.data.id);
      const updated = await updateBookingStatus(parsed.data.id, parsed.data.status);
      if (!updated) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }
      await syncTicket(
        "bookingId",
        updated.id,
        ticketStatusForBooking(updated.status),
        `Booking status: ${updated.status}`,
      );
      await logAudit(agent, `booking.${updated.status}`, "booking", updated.id);

      // Customer-facing event (M1): the subscriber writes the account row and email.
      await publishStatusChange({
        entityType: "booking",
        entityId: updated.id,
        from: before?.status ?? updated.status,
        to: updated.status,
        actorId: agent.id,
      });

      // Cancelling a booking expires an unpaid payment; a paid one stays for
      // the team to refund from Dashboard → Payments.
      if (updated.status === "cancelled") {
        const payment = await getPaymentForEntity("booking", updated.id);
        if (payment && payment.status === "pending") {
          await applyPaymentEvent({ type: "expired", paymentId: payment.id }, agent);
        }
      }
      return NextResponse.json(updated);
    } catch (err) {
      if (err instanceof BookingConflictError) {
        return NextResponse.json({ error: err.message }, { status: 409 });
      }
      throw err;
    }
  } catch (e) {
    return apiError(e);
  }
}
