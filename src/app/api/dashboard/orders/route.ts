import { NextResponse } from "next/server";
import { InvalidTransitionError, ORDER_TRANSITIONS, eventForTarget, transition } from "@/platform/transitions";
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
    // Re-sending the status an order already has is a no-op: no write, no audit
    // row, no second customer email.
    if (existing.status === parsed.data.status) {
      return NextResponse.json(existing);
    }

    // One transition path (docs/v3.0-architecture-review.md §2.3): the table
    // decides whether the move is legal before anything is written. Going
    // backwards, or out of a finished order, is a 409.
    const event = eventForTarget(ORDER_TRANSITIONS, existing.status, parsed.data.status);
    if (!event) {
      throw new InvalidTransitionError(existing.status, `order.${parsed.data.status}`);
    }

    const { entity: updated } = await transition({
      table: ORDER_TRANSITIONS,
      from: existing.status,
      event,
      apply: async (to) => {
        const next = await updateOrderStatus(parsed.data.id, to);
        if (!next) throw new Error("Order not found");
        return next;
      },
      onApplied: async ({ entity }) => {
        await syncTicket(
          "orderId",
          entity.id,
          ticketStatusForOrder(entity.status),
          `Order status: ${entity.status}`,
        );
        await logAudit(agent, `order.${entity.status}`, "order", entity.id);

        // Customer-facing event (M1): the subscriber writes the account row and email.
        await publishStatusChange({
          entityType: "order",
          entityId: entity.id,
          from: existing.status,
          to: entity.status,
          actorId: agent.id,
        });

        // Cancelling an order puts the reserved stock back and expires an unpaid
        // payment so the ticket, stock and payment states stay in step.
        if (entity.status === "cancelled") {
          const lines = entity.items
            .filter((item) => item.kind === "equipment")
            .map((item) => ({ listingId: item.listingId, quantity: item.quantity }));
          if (lines.length > 0) {
            await restoreEquipmentStock(lines).catch((err) =>
              console.error("[orders] Stock restore failed:", err),
            );
            revalidateListingCaches();
          }
          const payment = await getPaymentForEntity("order", entity.id);
          if (payment && payment.status === "pending") {
            await applyPaymentEvent({ type: "expired", paymentId: payment.id }, agent);
          }
        }

        // Completed orders create the vendor payout lines (reseller items only).
        if (entity.status === "completed") {
          const payouts = await ensurePayoutsForCompletedOrder(entity);
          for (const payout of payouts) {
            await logAudit(agent, "payout.created", "payout", payout.id, {
              orderId: payout.orderId,
              providerId: payout.providerId,
              net: String(payout.net),
            });
          }
        }
      },
    });

    // Re-read once: cancelling expires a pending payment and the payment
    // subscriber mirrors that back onto the order's paymentStatus.
    const result = (await getOrderById(updated.id)) ?? updated;
    return NextResponse.json(result);
  } catch (e) {
    return apiError(e);
  }
}
