import { NextResponse } from "next/server";
import { requireCustomer } from "@/lib/customer-auth";
import { addOrder, getOrdersByCustomer } from "@/lib/orders-store";
import { getCarById } from "@/lib/cars-store";
import {
  getEquipmentById,
  reserveEquipmentStock,
  restoreEquipmentStock,
} from "@/lib/equipment-store";
import { addSubmission } from "@/lib/store";
import { buildOrderConfirmationEmail, sendCustomerEmail } from "@/lib/notifications";
import { formatUGX } from "@/lib/pricing";
import { revalidateListingCaches } from "@/lib/revalidate";
import { toPublicPayment } from "@/lib/payments-store";
import { startOrderPayment } from "@/lib/payments-service";
import type { OrderItem } from "@/lib/types";
import { orderCreateSchema } from "@/lib/validation";

export async function GET() {
  try {
    const customer = await requireCustomer();
    return NextResponse.json(await getOrdersByCustomer(customer.id));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const customer = await requireCustomer();
    const body = await request.json();
    const parsed = orderCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid order request" },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const items: OrderItem[] = [];

    for (const requested of d.items) {
      const equipment = await getEquipmentById(requested.listingId);
      if (equipment) {
        if (typeof equipment.stock === "number" && equipment.stock <= 0) {
          return NextResponse.json(
            { error: `${equipment.name} is out of stock.` },
            { status: 409 },
          );
        }
        if (equipment.available === false) {
          return NextResponse.json(
            { error: `${equipment.name} is not currently available.` },
            { status: 409 },
          );
        }
        if (
          typeof equipment.stock === "number" &&
          equipment.stock < requested.quantity
        ) {
          return NextResponse.json(
            {
              error: `Only ${equipment.stock} × ${equipment.name} left in stock.`,
            },
            { status: 409 },
          );
        }
        const lineTotal = equipment.priceValue * requested.quantity;
        items.push({
          listingId: equipment.id,
          kind: "equipment",
          name: equipment.name,
          imageUrl: equipment.imageUrl,
          unitPrice: equipment.priceValue,
          quantity: requested.quantity,
          lineTotal,
          providerId: equipment.providerId,
        });
        continue;
      }

      const car = await getCarById(requested.listingId);
      if (car) {
        if (car.available === false) {
          return NextResponse.json(
            { error: `${car.name} is not currently available.` },
            { status: 409 },
          );
        }
        items.push({
          listingId: car.id,
          kind: "car",
          name: car.name,
          imageUrl: car.imageUrl,
          unitPrice: car.priceValue,
          quantity: 1,
          lineTotal: car.priceValue,
        });
        continue;
      }

      return NextResponse.json(
        { error: `Listing ${requested.listingId} not found.` },
        { status: 404 },
      );
    }

    const total = items.reduce((sum, item) => sum + item.lineTotal, 0);

    // Reserve stock atomically (serialized in the store) before creating the
    // order; the reservation is released if the order write fails.
    const equipmentLines = items
      .filter((item) => item.kind === "equipment")
      .map((item) => ({ listingId: item.listingId, quantity: item.quantity }));
    const reserved = await reserveEquipmentStock(equipmentLines);
    if (!reserved.ok) {
      return NextResponse.json({ error: reserved.error }, { status: 409 });
    }
    // Stock/availability changed → refresh the cached storefront feed.
    revalidateListingCaches();

    let order: Awaited<ReturnType<typeof addOrder>>;
    try {
      order = await addOrder({
        customerId: customer.id,
        customerName: customer.name,
        phone: d.phone,
        items,
        total,
        fulfilment: d.fulfilment,
        deliveryAddress: d.deliveryAddress || undefined,
        notes: d.notes || undefined,
        paymentStatus: "pending",
      });
    } catch (err) {
      await restoreEquipmentStock(equipmentLines).catch(() => undefined);
      revalidateListingCaches();
      throw err;
    }

    const summary = items.map((i) => `${i.quantity}× ${i.name}`).join(", ");

    // Every order creates a ticket (Ops queue) + notification, like every other flow.
    await addSubmission({
      type: "order",
      role: "customer",
      customerId: customer.id,
      name: customer.name,
      phone: d.phone,
      email: customer.email,
      message: `Order ${order.id.slice(0, 8).toUpperCase()} — ${summary}. Total ${formatUGX(
        total,
      )} · ${d.fulfilment === "delivery" ? "Delivery" : "Pickup at Nakawa"}.`,
      metadata: {
        orderId: order.id,
        total: formatUGX(total),
        items: String(items.length),
      },
      source: "website",
    });

    // Payment record + checkout link (manual instructions when no provider keys).
    let payment: Awaited<ReturnType<typeof startOrderPayment>> | null = null;
    try {
      payment = await startOrderPayment({
        order: {
          id: order.id,
          customerId: order.customerId,
          customerName: order.customerName,
          total: order.total,
        },
        customer: { name: customer.name, email: customer.email, phone: d.phone },
        description: `Order ${order.id.slice(0, 8).toUpperCase()} — ${summary}`,
      });
    } catch (err) {
      console.error("[orders] Failed to create payment:", err);
    }

    // Order confirmation email (best-effort; skipped when SMTP is not configured).
    if (customer.email) {
      const mail = buildOrderConfirmationEmail({
        name: customer.name,
        orderRef: order.id.slice(0, 8).toUpperCase(),
        items: items.map((i) => ({
          name: i.name,
          quantity: i.quantity,
          lineTotal: i.lineTotal,
        })),
        total: order.total,
        fulfilment: order.fulfilment,
        deliveryAddress: order.deliveryAddress,
        paymentRef: payment?.ref,
        paymentAmount: payment?.amount,
        instructions: payment?.instructions,
        redirectUrl: payment?.checkoutUrl,
      });
      void sendCustomerEmail({ to: customer.email, ...mail });
    }

    return NextResponse.json(
      { order, payment: payment ? toPublicPayment(payment) : null },
      { status: 201 },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : 500 },
    );
  }
}
