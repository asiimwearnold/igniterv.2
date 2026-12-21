import { NextResponse } from "next/server";
import { requireCustomer } from "@/lib/customer-auth";
import { addOrder, getOrdersByCustomer } from "@/lib/orders-store";
import { getCarById } from "@/lib/cars-store";
import { getEquipmentById } from "@/lib/equipment-store";
import { addSubmission } from "@/lib/store";
import { formatUGX } from "@/lib/pricing";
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
        if (equipment.available === false) {
          return NextResponse.json(
            { error: `${equipment.name} is not currently available.` },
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
    const order = await addOrder({
      customerId: customer.id,
      customerName: customer.name,
      phone: d.phone,
      items,
      total,
      fulfilment: d.fulfilment,
      deliveryAddress: d.deliveryAddress || undefined,
      notes: d.notes || undefined,
    });

    // Every order creates a ticket (Ops queue) + notification, like every other flow.
    await addSubmission({
      type: "order",
      role: "customer",
      name: customer.name,
      phone: d.phone,
      email: customer.email,
      message: `Order ${order.id.slice(0, 8).toUpperCase()} — ${items
        .map((i) => `${i.quantity}× ${i.name}`)
        .join(", ")}. Total ${formatUGX(total)} · ${
        d.fulfilment === "delivery" ? "Delivery" : "Pickup at Nakawa"
      }.`,
      metadata: {
        orderId: order.id,
        total: formatUGX(total),
        items: String(items.length),
      },
      source: "website",
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : 500 },
    );
  }
}
