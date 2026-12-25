import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { paymentProviderStatus } from "@/lib/payments";
import { getPaymentById, listPayments } from "@/lib/payments-store";
import { markPaymentPaid, refundPayment } from "@/lib/payments-service";
import { paymentActionSchema } from "@/lib/validation";

/** Ops/Admin: every payment record plus the active provider's health. */
export async function GET() {
  try {
    await requirePermission("payments", "view");
    return NextResponse.json({
      payments: await listPayments(),
      provider: paymentProviderStatus(),
    });
  } catch (e) {
    return apiError(e);
  }
}

/**
 * Ops/Admin actions:
 *   mark_paid — record an offline/manual collection (idempotent)
 *   refund    — refund a paid payment; online providers are called first
 */
export async function PATCH(request: Request) {
  try {
    const agent = await requirePermission("payments", "edit");
    const parsed = paymentActionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const payment = await getPaymentById(parsed.data.id);
    if (!payment) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    }

    if (parsed.data.action === "mark_paid") {
      // Already settled — return as-is so a double click is harmless.
      if (payment.status === "paid" || payment.status === "refunded") {
        return NextResponse.json(payment);
      }
      const result = await markPaymentPaid(payment, agent);
      return NextResponse.json(result.payment);
    }

    // Refunds are admin-only (per the role model): ops may confirm a payment,
    // only an admin may reverse money back out.
    if (agent.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (payment.status !== "paid") {
      return NextResponse.json(
        { error: "Only a paid payment can be refunded" },
        { status: 409 },
      );
    }
    try {
      const result = await refundPayment(payment, agent);
      return NextResponse.json(result.payment);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Refund failed";
      return NextResponse.json({ error: msg }, { status: 502 });
    }
  } catch (e) {
    return apiError(e);
  }
}
