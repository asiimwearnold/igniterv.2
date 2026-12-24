import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { requireCustomer } from "@/lib/customer-auth";
import { getBookingById, updateBookingStatus } from "@/lib/bookings-store";
import { belongsToCustomer } from "@/lib/customer-link";
import { logAudit } from "@/lib/audit";
import { getPaymentForEntity } from "@/lib/payments-store";
import { applyPaymentEvent, refundPayment } from "@/lib/payments-service";
import { syncTicket } from "@/lib/tickets";

/** A customer cancels their own pending/confirmed rental booking. */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const customer = await requireCustomer();
    const { id } = await params;
    const booking = await getBookingById(id);
    if (!booking || !belongsToCustomer(customer, booking)) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }
    if (booking.status !== "pending" && booking.status !== "confirmed") {
      return NextResponse.json(
        { error: "This booking can no longer be cancelled online." },
        { status: 409 },
      );
    }
    const updated = await updateBookingStatus(booking.id, "cancelled");
    await syncTicket("bookingId", booking.id, "closed", "Cancelled by customer");
    await logAudit(
      { id: customer.id, name: customer.name },
      "booking.customer_cancel",
      "booking",
      booking.id,
    );

    // Keep the linked payment in step: expire an unpaid payment, refund a paid
    // one. A provider failure (e.g. missing Stripe keys) leaves the payment for
    // the team to refund from Dashboard → Payments.
    let refund: "none" | "expired" | "refunded" | "pending" = "none";
    const payment = await getPaymentForEntity("booking", booking.id);
    if (payment) {
      if (payment.status === "pending") {
        await applyPaymentEvent(
          { type: "expired", paymentId: payment.id },
          { id: customer.id, name: customer.name },
        );
        refund = "expired";
      } else if (payment.status === "paid") {
        try {
          await refundPayment(payment, { id: customer.id, name: customer.name });
          refund = "refunded";
        } catch (err) {
          console.error("[bookings] Auto-refund failed:", err);
          refund = "pending";
        }
      }
    }

    const fresh = await getBookingById(booking.id);
    return NextResponse.json({ booking: fresh ?? updated, refund });
  } catch (e) {
    return apiError(e);
  }
}
