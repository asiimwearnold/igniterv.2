import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { getBookingById } from "@/lib/bookings-store";
import { getCarById } from "@/lib/cars-store";
import { listTrips } from "@/lib/telemetry-store";
import { buildTripView } from "@/lib/telemetry";

/** GET — every active rental trip, for the Bookings panel trip strip. */
export async function GET() {
  try {
    await requirePermission("bookings", "view");
    const trips = await listTrips();
    const active = await Promise.all(
      trips.map(async ({ bookingId, trip }) => {
        if (!trip.startedAt || trip.endedAt) return null;
        const booking = await getBookingById(bookingId);
        if (!booking) return null;
        const car = await getCarById(booking.itemId).catch(() => null);
        return {
          booking: {
            id: booking.id,
            kind: booking.kind,
            itemName: booking.itemName,
            customerName: booking.customerName,
            phone: booking.phone,
            startDate: booking.startDate,
            endDate: booking.endDate,
            status: booking.status,
          },
          view: await buildTripView(booking, trip, car),
        };
      }),
    );
    return NextResponse.json(active.filter(Boolean));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500 },
    );
  }
}
