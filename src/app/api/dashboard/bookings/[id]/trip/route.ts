import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import {
  BookingConflictError,
  getBookingById,
  updateBookingStatus,
} from "@/lib/bookings-store";
import { getCarById } from "@/lib/cars-store";
import { endTrip, getTrip, startTrip } from "@/lib/telemetry-store";
import {
  buildTripView,
  getTelemetryProvider,
  selectedProviderName,
} from "@/lib/telemetry";
import { z } from "zod";

const schema = z.object({
  action: z.enum(["start", "end", "simulate"]),
  endOdometerKm: z.number().positive().optional(),
});

/** POST — ops starts, ends, or simulates a rental trip. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requirePermission("bookings", "edit");
    const { id } = await params;
    const parsed = schema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const booking = await getBookingById(id);
    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }
    const car = await getCarById(booking.itemId).catch(() => null);

    if (parsed.data.action === "start") {
      if (booking.status !== "confirmed" && booking.status !== "active") {
        return NextResponse.json(
          { error: "Confirm the booking before starting the trip." },
          { status: 400 },
        );
      }
      if (booking.status !== "active") await updateBookingStatus(id, "active");
      const trip = await startTrip(id, { provider: selectedProviderName() });
      return NextResponse.json({ view: await buildTripView(booking, trip, car) });
    }

    if (parsed.data.action === "simulate") {
      // Demo helper: back-date the start ~25 min so a mock track is visible.
      if (booking.status !== "active") await updateBookingStatus(id, "active");
      const startedAt = new Date(Date.now() - 25 * 60_000).toISOString();
      const trip = await startTrip(id, { provider: "mock", startedAt });
      return NextResponse.json({ view: await buildTripView(booking, trip, car) });
    }

    // end
    const existing = await getTrip(id);
    if (!existing) {
      return NextResponse.json({ error: "Trip has not started." }, { status: 400 });
    }
    const provider = getTelemetryProvider(existing.provider);
    const from = existing.startedAt ?? booking.startDate;
    const summary = await provider.getTripSummary(
      existing.deviceId ?? id,
      from,
      new Date().toISOString(),
    );
    const trip = await endTrip(id, {
      endOdometerKm: parsed.data.endOdometerKm,
      summary: summary ?? undefined,
    });
    if (booking.status !== "completed") await updateBookingStatus(id, "completed");
    return NextResponse.json({ view: await buildTripView(booking, trip!, car) });
  } catch (e) {
    if (e instanceof BookingConflictError) {
      return NextResponse.json({ error: e.message }, { status: 409 });
    }
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500 },
    );
  }
}
