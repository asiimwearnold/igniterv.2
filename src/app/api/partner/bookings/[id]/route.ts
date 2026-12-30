import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import {
  getMechanicBookingById,
  respondMechanicBooking,
} from "@/lib/mechanics-store";
import { requireProvider } from "@/lib/provider-auth";
import { publishCustomerEvent } from "@/lib/comms/subscribers";
import { mechanicBookingRespondSchema } from "@/lib/validation";

/** POST: this mechanic accepts (confirm) or declines (decline) a request. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const provider = await requireProvider();
    if (provider.kind !== "mechanic" || !provider.publishedId) {
      throw new Error("Forbidden");
    }
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const parsed = mechanicBookingRespondSchema.safeParse({ ...body, id });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request" },
        { status: 400 },
      );
    }
    const booking = await getMechanicBookingById(id);
    if (!booking || booking.mechanicId !== provider.publishedId) {
      throw new Error("Forbidden");
    }
    const status = parsed.data.action === "confirm" ? "confirmed" : "cancelled";
    const updated = await respondMechanicBooking(id, {
      status,
      quotedPrice: parsed.data.quotedPrice,
      partnerNote: parsed.data.note,
    });
    // The status alone cannot tell accept from decline for the customer, so the
    // partner action names the event explicitly (M1).
    await publishCustomerEvent({
      type: parsed.data.action === "confirm" ? "job.accepted" : "job.declined",
      entityType: "job",
      entityId: id,
      meta: { via: "partner" },
    });
    return NextResponse.json({ booking: updated });
  } catch (e) {
    return apiError(e);
  }
}
