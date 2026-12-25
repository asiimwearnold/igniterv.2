import { NextResponse } from "next/server";
import { getCarById } from "@/lib/cars-store";
import {
  addBooking,
  findBookingConflict,
  updateBookingPaymentStatus,
} from "@/lib/bookings-store";
import { getSessionCustomer } from "@/lib/customer-auth";
import { buildBookingConfirmationEmail, sendCustomerEmail } from "@/lib/notifications";
import { toPublicPayment } from "@/lib/payments-store";
import { startBookingPayment } from "@/lib/payments-service";
import { calcRentalDays, calcRentalTotal, formatRate, formatUGX } from "@/lib/pricing";
import { addSubmission } from "@/lib/store";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { bookingCreateSchema } from "@/lib/validation";

const MAX_RENTAL_DAYS = 90;

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export async function POST(request: Request) {
  try {
    const gate = rateLimit(`form:bookings:${clientKey(request)}`, 20, 10 * 60 * 1000);
    if (!gate.ok) return tooManyRequests(gate.retryAfterSeconds);
    const body = await request.json();
    const parsed = bookingCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid booking request" },
        { status: 400 },
      );
    }

    const d = parsed.data;

    if (d.startDate < todayISO()) {
      return NextResponse.json(
        { error: "Start date cannot be in the past." },
        { status: 400 },
      );
    }

    const isVehicleRental = d.kind === "car_rental" || d.kind === "bike_rental";
    if (!isVehicleRental) {
      return NextResponse.json(
        { error: "Parts and accessories are sold in the store, not rented." },
        { status: 400 },
      );
    }

    const item = await getCarById(d.itemId);

    if (!item) {
      return NextResponse.json({ error: "Item not found." }, { status: 404 });
    }

    if (item.available === false) {
      return NextResponse.json(
        { error: "This item is not currently available." },
        { status: 409 },
      );
    }

    // A bike must be booked as a bike rental and vice-versa.
    if (d.kind === "bike_rental" && item.category !== "bike") {
      return NextResponse.json({ error: "This item is not a bike." }, { status: 400 });
    }
    if (d.kind === "car_rental" && item.category === "bike") {
      return NextResponse.json(
        { error: "This is a bike — book it as a bike rental." },
        { status: 400 },
      );
    }

    const mode = item.listingMode ?? "sale";
    const rentable =
      (mode === "rent" || mode === "sale_and_rent") &&
      Boolean(item.dailyRate && item.dailyRate > 0);
    if (!rentable || !item.dailyRate) {
      return NextResponse.json(
        { error: "This item is not available for rent." },
        { status: 400 },
      );
    }

    const days = calcRentalDays(d.startDate, d.endDate);
    if (days < 1 || days > MAX_RENTAL_DAYS) {
      return NextResponse.json(
        { error: `Rentals must be between 1 and ${MAX_RENTAL_DAYS} days.` },
        { status: 400 },
      );
    }

    const conflict = await findBookingConflict(item.id, d.startDate, d.endDate);
    if (conflict) {
      return NextResponse.json(
        {
          error:
            "Those dates are already booked for this item. Please choose different dates.",
        },
        { status: 409 },
      );
    }

    const dailyRate = item.dailyRate;
    const total = calcRentalTotal(days, dailyRate, item.weeklyRate);
    const deposit = item.rentalDeposit ?? 0;

    const sessionCustomer = await getSessionCustomer().catch(() => null);

    const booking = await addBooking({
      kind: d.kind,
      itemId: item.id,
      itemName: item.name,
      customerId: sessionCustomer?.id,
      customerName: d.customerName,
      phone: d.phone,
      email: d.email || undefined,
      startDate: d.startDate,
      endDate: d.endDate,
      days,
      dailyRate,
      total,
      deposit,
      pickupLocation: d.pickupLocation || undefined,
      notes: d.notes || undefined,
    });

    // Mirror the booking as a lead so it shows up in Leads and triggers notifications.
    await addSubmission({
      type: "rental_booking",
      role: "customer",
      customerId: sessionCustomer?.id,
      name: d.customerName,
      phone: d.phone,
      email: d.email || undefined,
      message: `${d.kind === "bike_rental" ? "Bike rental" : "Car rental"}: ${item.name} — ${d.startDate} to ${d.endDate} (${days} day${days > 1 ? "s" : ""}). Estimated total ${formatUGX(total)}.`,
      metadata: {
        bookingId: booking.id,
        item: item.name,
        days: String(days),
        rate: formatRate(dailyRate),
        total: formatUGX(total),
      },
      source: "website",
    });

    // Payment record + checkout link: rental total + refundable deposit upfront.
    let payment: Awaited<ReturnType<typeof startBookingPayment>> | null = null;
    try {
      payment = await startBookingPayment({
        booking: {
          id: booking.id,
          customerId: booking.customerId,
          customerName: booking.customerName,
          total: booking.total,
          deposit: booking.deposit,
        },
        customer: {
          name: booking.customerName,
          email: booking.email || sessionCustomer?.email,
          phone: booking.phone,
        },
        description: `Rental ${item.name} — ${d.startDate} to ${d.endDate} (${days} day${
          days > 1 ? "s" : ""
        })`,
      });
    } catch (err) {
      console.error("[bookings] Failed to create payment:", err);
    }
    const updatedBooking = payment
      ? ((await updateBookingPaymentStatus(booking.id, "pending")) ?? booking)
      : booking;

    // Confirmation email (best-effort; skipped when SMTP is not configured).
    const emailTo = booking.email || sessionCustomer?.email;
    if (emailTo) {
      const mail = buildBookingConfirmationEmail({
        name: booking.customerName,
        ref: booking.id.slice(0, 8).toUpperCase(),
        itemName: item.name,
        startDate: booking.startDate,
        endDate: booking.endDate,
        days: booking.days,
        total: booking.total,
        deposit: booking.deposit,
        paymentRef: payment?.ref,
        paymentAmount: payment?.amount,
        instructions: payment?.instructions,
        redirectUrl: payment?.checkoutUrl,
      });
      void sendCustomerEmail({ to: emailTo, ...mail });
    }

    return NextResponse.json(
      { booking: updatedBooking, payment: payment ? toPublicPayment(payment) : null },
      { status: 201 },
    );
  } catch (err) {
    console.error("[bookings] Failed to create booking:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
