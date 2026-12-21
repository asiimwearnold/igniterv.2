import { NextResponse } from "next/server";
import {
  BookingConflictError,
  getBookings,
  updateBookingStatus,
} from "@/lib/bookings-store";
import { requireAgent, requireOps } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { syncTicket, ticketStatusForBooking } from "@/lib/tickets";
import { bookingStatusSchema } from "@/lib/validation";

export async function GET() {
  try {
    await requireAgent();
    return NextResponse.json(await getBookings());
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "Unauthorized" ? 401 : 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const agent = await requireOps();
    const body = await request.json();
    const parsed = bookingStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    try {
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
