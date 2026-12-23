import { NextResponse } from "next/server";
import {
  addMechanicBooking,
  getMechanicBookings,
  getMechanicById,
  getMechanics,
} from "@/lib/mechanics-store";
import { addSubmission } from "@/lib/store";
import { getSessionCustomer } from "@/lib/customer-auth";
import { serviceLocationLabels } from "@/lib/types";
import { formatUGX } from "@/lib/pricing";
import { mechanicBookingSchema } from "@/lib/validation";
import { getProviders } from "@/lib/providers-store";
import {
  buildMechanicBookingRequestEmail,
  sendEmail,
  sendWhatsApp,
} from "@/lib/notifications";

/**
 * The signed-in customer's own mechanic bookings (most recent first, limited
 * to the fields the booking form uses to prefill the last vehicle).
 */
export async function GET() {
  try {
    const customer = await getSessionCustomer().catch(() => null);
    if (!customer) {
      return NextResponse.json(
        { error: "Sign in to see your bookings." },
        { status: 401 },
      );
    }
    const all = await getMechanicBookings();
    const bookings = all
      .filter((b) => b.customerId === customer.id)
      .slice(0, 5)
      .map((b) => ({
        id: b.id,
        mechanicId: b.mechanicId,
        mechanicName: b.mechanicName,
        vehicle: b.vehicle,
        serviceType: b.serviceType,
        preferredDate: b.preferredDate,
        status: b.status,
      }));
    return NextResponse.json({ bookings });
  } catch (err) {
    console.error("[mechanics] Failed to read customer bookings:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = mechanicBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid booking request" },
        { status: 400 },
      );
    }

    const d = parsed.data;

    if (d.preferredDate < new Date().toISOString().slice(0, 10)) {
      return NextResponse.json(
        { error: "Preferred date cannot be in the past." },
        { status: 400 },
      );
    }

    let mechanic = null;
    if (d.mechanicId) {
      mechanic = await getMechanicById(d.mechanicId);
      if (!mechanic) {
        return NextResponse.json({ error: "Mechanic not found." }, { status: 404 });
      }
      if (mechanic.available === false) {
        return NextResponse.json(
          { error: "That mechanic is not accepting bookings right now." },
          { status: 409 },
        );
      }
    } else {
      const all = await getMechanics();
      const eligible = all.find(
        (m) => m.available !== false && m.services.includes(d.serviceType),
      );
      mechanic = eligible ?? all.find((m) => m.available !== false) ?? null;
    }

    const sessionCustomer = await getSessionCustomer().catch(() => null);

    const booking = await addMechanicBooking({
      mechanicId: mechanic?.id,
      mechanicName: mechanic ? `${mechanic.name} (${mechanic.garage})` : undefined,
      customerId: sessionCustomer?.id,
      customerName: d.customerName,
      phone: d.phone,
      email: d.email || undefined,
      vehicle: d.vehicle,
      serviceType: d.serviceType,
      preferredDate: d.preferredDate,
      preferredTime: d.preferredTime,
      serviceLocation: d.serviceLocation,
      notes: d.notes || undefined,
    });

    await addSubmission({
      type: "mechanic_booking",
      role: "customer",
      customerId: sessionCustomer?.id,
      name: d.customerName,
      phone: d.phone,
      email: d.email || undefined,
      message: `Mechanic booking: ${d.serviceType} for ${d.vehicle} — ${d.preferredDate} (${d.preferredTime}), ${serviceLocationLabels[d.serviceLocation]}.${
        mechanic ? ` Assigned to ${mechanic.name} — ${mechanic.garage}, from ${formatUGX(mechanic.priceFrom)}.` : ""
      }`,
      metadata: {
        mechanicBookingId: booking.id,
        service: d.serviceType,
        vehicle: d.vehicle,
        date: `${d.preferredDate} ${d.preferredTime}`,
        mechanic: mechanic ? mechanic.garage : "Any available",
      },
      source: "website",
    });

    // Alert the mechanic (email + WhatsApp when configured). Best-effort —
    // the booking succeeds regardless, and the request also lands in their
    // partner-portal Requests tab.
    let notifiedEmail = false;
    let notifiedWhatsApp = false;
    if (mechanic) {
      const providers = await getProviders().catch(() => []);
      const provider = providers.find(
        (p) =>
          p.kind === "mechanic" &&
          p.status === "approved" &&
          p.publishedId === mechanic.id,
      );
      if (provider) {
        const reference = booking.id.slice(0, 8).toUpperCase();
        const email = buildMechanicBookingRequestEmail({
          mechanicName: mechanic.name,
          garage: mechanic.garage,
          customerName: d.customerName,
          vehicle: d.vehicle,
          serviceType: d.serviceType,
          preferredDate: d.preferredDate,
          preferredTime: d.preferredTime,
          serviceLocation: serviceLocationLabels[d.serviceLocation],
          notes: d.notes,
          reference,
        });
        const [em, wa] = await Promise.allSettled([
          sendEmail({ to: provider.email, subject: email.subject, text: email.text }),
          provider.phone
            ? sendWhatsApp(provider.phone, email.text)
            : Promise.resolve({ sent: false }),
        ]);
        notifiedEmail = em.status === "fulfilled" && em.value.sent;
        notifiedWhatsApp = wa.status === "fulfilled" && wa.value.sent;
      }
    }

    return NextResponse.json(
      { booking, notified: { email: notifiedEmail, whatsapp: notifiedWhatsApp } },
      { status: 201 },
    );
  } catch (err) {
    console.error("[mechanics] Failed to create booking:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
