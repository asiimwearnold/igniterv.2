import { NextResponse } from "next/server";
import { requireCustomer } from "@/lib/customer-auth";
import { getBookingById } from "@/lib/bookings-store";
import { getCarById } from "@/lib/cars-store";
import { belongsToCustomer } from "@/lib/customer-link";
import { getTrip } from "@/lib/telemetry-store";
import { buildTripView } from "@/lib/telemetry";

/** GET — a renter's live trip (position, speed, distance, end-of-trip cost). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const customer = await requireCustomer();
    const { id } = await params;
    const booking = await getBookingById(id);
    if (!booking || !belongsToCustomer(customer, booking)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const trip = await getTrip(booking.id);
    if (!trip) return NextResponse.json({ trip: null });
    const car = await getCarById(booking.itemId).catch(() => null);
    return NextResponse.json({ trip: await buildTripView(booking, trip, car) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : 500 },
    );
  }
}
