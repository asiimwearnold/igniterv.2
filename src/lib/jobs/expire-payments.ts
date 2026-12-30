import { listPayments } from "@/lib/payments-store";
import { applyPaymentEvent } from "@/lib/payments-service";

/**
 * expire:payments (phase M2, finding V2-20).
 *
 * A pending payment that nobody ever pays used to stay "pending" until someone
 * cancelled the order or the provider sent a webhook. A payment older than
 * `PAYMENT_EXPIRE_HOURS` (default 24, matching the v1.0 money table
 * "MoMo within 24h of confirm") is expired here through the same
 * `applyPaymentEvent` the webhook uses, so the linked order/booking mirrors the
 * expired status and the audit trail shows who did it (system).
 *
 * The customer can still retry: `retryPayment` re-opens pending, failed and
 * expired payments. Idempotent: only `pending` rows are touched.
 */
export const PAYMENT_EXPIRE_HOURS = Number(process.env.PAYMENT_EXPIRE_HOURS ?? 24);

export async function expirePayments(
  now: Date,
): Promise<{ processed: number; detail?: string }> {
  const cutoff = now.getTime() - PAYMENT_EXPIRE_HOURS * 3_600_000;
  const payments = await listPayments();
  const stale = payments.filter(
    (p) => p.status === "pending" && new Date(p.createdAt).getTime() < cutoff,
  );

  let processed = 0;
  for (const payment of stale) {
    const result = await applyPaymentEvent({ type: "expired", paymentId: payment.id }, null);
    if (result.changed) processed += 1;
  }

  return {
    processed,
    detail: processed ? `expired ${processed} unpaid payment(s)` : undefined,
  };
}
