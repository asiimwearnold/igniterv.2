import { NextResponse } from "next/server";
import { requireAgent, requireOps } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { getOrders, updateOrderStatus } from "@/lib/orders-store";
import { syncTicket, ticketStatusForOrder } from "@/lib/tickets";
import { orderStatusSchema } from "@/lib/validation";

export async function GET() {
  try {
    await requireAgent();
    return NextResponse.json(await getOrders());
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const agent = await requireOps();
    const body = await request.json();
    const parsed = orderStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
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
    return NextResponse.json(updated);
  } catch (e) {
    return apiError(e);
  }
}
