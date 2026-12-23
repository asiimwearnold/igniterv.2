import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { getMechanicBookings } from "@/lib/mechanics-store";
import { requireProvider } from "@/lib/provider-auth";
import { isDirectContactActive } from "@/lib/providers-store";
import { serviceLocationLabels } from "@/lib/types";

/** GET — this mechanic partner's booking requests (never other garages'). */
export async function GET() {
  try {
    const provider = await requireProvider();
    if (provider.kind !== "mechanic" || !provider.publishedId) {
      throw new Error("Forbidden");
    }
    const direct = isDirectContactActive(provider);
    const maskPhone = (p: string) => `${p.slice(0, 5)}•••••${p.slice(-2)}`;
    const all = await getMechanicBookings();
    const bookings = all
      .filter((b) => b.mechanicId === provider.publishedId)
      .map((b) => ({
        id: b.id,
        reference: b.id.slice(0, 8).toUpperCase(),
        customerName: b.customerName,
        phone: maskPhone(b.phone),
        canCallCustomer: direct,
        vehicle: b.vehicle,
        serviceType: b.serviceType,
        preferredDate: b.preferredDate,
        preferredTime: b.preferredTime,
        serviceLocation: b.serviceLocation,
        serviceLocationLabel: serviceLocationLabels[b.serviceLocation],
        notes: b.notes,
        status: b.status,
        quotedPrice: b.quotedPrice,
        partnerNote: b.partnerNote,
        createdAt: b.createdAt,
      }));
    return NextResponse.json({
      bookings,
      pending: bookings.filter((b) => b.status === "pending").length,
      canCallCustomer: direct,
    });
  } catch (e) {
    return apiError(e);
  }
}
