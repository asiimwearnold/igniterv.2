import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { restoreEquipmentStock } from "@/lib/equipment-store";
import { getOrderById, getOrders, updateOrderStatus } from "@/lib/orders-store";
import { getPaymentForEntity } from "@/lib/payments-store";
import { applyPaymentEvent } from "@/lib/payments-service";
import { ensurePayoutsForCompletedOrder } from "@/lib/payouts-store";
import { revalidateListingCaches } from "@/lib/revalidate";
import { syncTicket, ticketStatusForOrder } from "@/lib/tickets";
import { publishStatusChange } from "@/lib/comms/status-events";
import { orderStatusSchema } from "@/lib/validation";

export async function GET() {
  try {
    await requirePermission("orders", "view");
    return NextResponse.json(await getOrders());
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const agent = await requirePermission("orders", "edit");
    const body = await request.json();
    const parsed = orderStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const existing = await getOrderById(parsed.data.id);
    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    const updated = await updateOrderStatus(parsed.data.id, parsed.data.status);
    if (!updated) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    await syncTicket(
      "orderId",
      updated.id,
      ticketStatusForOrder(updated.status),
      `Order status: ${updated.status}`,
    );
    await logAudit(agent, `order.${updated.status}`, "order", updated.id);

    // Customer-facing event (M1): the subscriber writes the account row and email.
    await publishStatusChange({
      entityType: "order",
      entityId: updated.id,
      from: existing.status,
      to: updated.status,
      actorId: agent.id,
    });

    let result = updated;

    // Cancelling an order puts the reserved stock back and expires an unpaid
    // payment so the ticket, stock and payment states stay in step.
    if (updated.status === "cancelled" && existing.status !== "cancelled") {
      const lines = updated.items
        .filter((item) => item.kind === "equipment")
        .map((item) => ({ listingId: item.listingId, quantity: item.quantity }));
      if (lines.length > 0) {
        await restoreEquipmentStock(lines).catch((err) =>
          console.error("[orders] Stock restore failed:", err),
        );
        revalidateListingCaches();
      }
      const payment = await getPaymentForEntity("order", updated.id);
      if (payment && payment.status === "pending") {
        await applyPaymentEvent({ type: "expired", paymentId: payment.id }, agent);
        result = (await getOrderById(updated.id)) ?? updated;
      }
    }

    // Completed orders create the vendor payout lines (reseller items only).
    if (updated.status === "completed") {
      const payouts = await ensurePayoutsForCompletedOrder(updated);
      for (const payout of payouts) {
        await logAudit(agent, "payout.created", "payout", payout.id, {
          orderId: payout.orderId,
          providerId: payout.providerId,
          net: String(payout.net),
        });
      }
    }
    return NextResponse.json(result);
  } catch (e) {
    return apiError(e);
  }
}
