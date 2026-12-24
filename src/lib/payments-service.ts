import { logAudit } from "./audit";
import { updateBookingPaymentStatus } from "./bookings-store";
import { getCustomerById } from "./customers-store";
import { buildPaymentReceiptEmail, sendCustomerEmail } from "./notifications";
import { createStaffNotification } from "./notifications-store";
import { updateOrderPaymentStatus } from "./orders-store";
import { getActiveProvider, getProvider } from "./payments";
import type { PaymentProvider, WebhookEvent } from "./payments";
import { createPayment, getPaymentById, listPayments, patchPayment } from "./payments-store";
import { formatUGX } from "./pricing";
import type { Payment, PaymentStatus } from "./types";

/** Where the customer lands after a provider redirect, per entity type. */
function returnPathFor(entityType: Payment["entityType"]): string {
  if (entityType === "booking") return "/account?tab=bookings";
  if (entityType === "car_reservation") return "/account?tab=orders";
  return "/account?tab=orders";
}

function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

function withParam(url: string, param: string): string {
  return `${url}${url.includes("?") ? "&" : "?"}${param}`;
}

/** Copy shown when a provider call fails — the payment simply stays pending. */
function fallbackInstructions(payment: Payment): string {
  return `Quote reference ${payment.ref} when you pay. Our team will call you to arrange payment.`;
}

async function attachCheckout(
  payment: Payment,
  provider: PaymentProvider,
  input: {
    description: string;
    customer: { name: string; email?: string; phone: string };
    returnPath?: string;
  },
): Promise<Payment> {
  const back = `${appUrl()}${input.returnPath ?? "/account?tab=orders"}`;
  try {
    const result = await provider.createCheckout({
      payment,
      description: input.description,
      customer: input.customer,
      returnUrl: withParam(back, "payment=success"),
      cancelUrl: withParam(back, "payment=cancelled"),
    });
    return (
      (await patchPayment(payment.id, {
        providerRef: result.providerRef ?? payment.providerRef,
        checkoutUrl: result.redirectUrl,
        instructions: result.instructions,
      })) ?? payment
    );
  } catch (err) {
    console.error(`[payments] ${provider.id} checkout failed:`, err);
    return (
      (await patchPayment(payment.id, {
        instructions: fallbackInstructions(payment),
      })) ?? payment
    );
  }
}

/**
 * Create the payment record for a new order and ask the active provider for a
 * checkout link. Never throws a provider failure into order creation: the
 * payment stays pending with fallback instructions instead.
 */
export async function startOrderPayment(input: {
  order: { id: string; customerId: string; customerName: string; total: number };
  customer: { name: string; email?: string; phone: string };
  description: string;
}): Promise<Payment> {
  const { provider } = getActiveProvider();
  const payment = await createPayment({
    entityType: "order",
    entityId: input.order.id,
    customerId: input.order.customerId,
    customerName: input.order.customerName,
    amount: input.order.total,
    method: provider.id,
    description: input.description,
  });
  return attachCheckout(payment, provider, {
    description: input.description,
    customer: input.customer,
  });
}

/**
 * Create the payment record for a new rental booking. Per the target model the
 * customer pays the rental total plus the refundable deposit upfront.
 * Guest bookings (no account) still get a reference the team can match.
 */
export async function startBookingPayment(input: {
  booking: {
    id: string;
    customerId?: string;
    customerName: string;
    total: number;
    deposit: number;
  };
  customer: { name: string; email?: string; phone: string };
  description: string;
}): Promise<Payment> {
  const { provider } = getActiveProvider();
  const amount = input.booking.total + Math.max(0, input.booking.deposit);
  const payment = await createPayment({
    entityType: "booking",
    entityId: input.booking.id,
    customerId: input.booking.customerId ?? "guest",
    customerName: input.booking.customerName,
    amount,
    method: provider.id,
    description: input.description,
  });
  return attachCheckout(payment, provider, {
    description: input.description,
    customer: input.customer,
    returnPath: returnPathFor("booking"),
  });
}

/** Re-open a pending/failed/expired payment (fresh checkout link or copy). */
export async function retryPayment(
  payment: Payment,
  customer: { name: string; email?: string; phone: string },
): Promise<Payment> {
  if (payment.status !== "pending" && payment.status !== "failed" && payment.status !== "expired") {
    return payment;
  }
  const provider = getProvider(payment.method) ?? getActiveProvider().provider;
  const reopened =
    (await patchPayment(payment.id, {
      status: "pending",
      checkoutUrl: undefined,
    })) ?? payment;
  return attachCheckout(reopened, provider, {
    description: reopened.description ?? `Payment ${reopened.ref}`,
    customer,
    returnPath: returnPathFor(reopened.entityType),
  });
}

async function syncEntityStatus(
  payment: Payment,
  status: PaymentStatus,
): Promise<void> {
  if (payment.entityType === "order") {
    await updateOrderPaymentStatus(payment.entityId, status);
  }
  if (payment.entityType === "booking") {
    await updateBookingPaymentStatus(payment.entityId, status);
  }
  // Car reservations mirror their payment status once that flow collects money
  // (Phase 2 of the v1.0 plan).
}

/** Receipt email to the customer when a payment settles (best-effort). */
async function notifyCustomerPaymentReceived(payment: Payment): Promise<void> {
  if (!payment.customerId || payment.customerId === "guest") return;
  const customer = await getCustomerById(payment.customerId);
  if (!customer?.email) return;
  const mail = buildPaymentReceiptEmail({
    name: customer.name,
    ref: payment.ref,
    amount: payment.amount,
    description: payment.description,
    entityType: payment.entityType,
    entityRef: payment.entityId.slice(0, 8).toUpperCase(),
  });
  await sendCustomerEmail({ to: customer.email, ...mail });
}

async function notifyOpsPaymentPaid(payment: Payment): Promise<void> {
  await createStaffNotification({
    audience: "ops",
    title: "Payment received",
    body: `${payment.customerName} — ${formatUGX(payment.amount)} (${payment.ref})`,
    href: "/dashboard/payments",
    entityType: payment.entityType,
    entityId: payment.entityId,
  });
}

/**
 * Apply a verified payment event (provider webhook or dashboard action) to
 * local state. Idempotent: a duplicate delivery leaves the payment untouched.
 */
export async function applyPaymentEvent(
  event: Omit<WebhookEvent, "eventId"> & { eventId?: string },
  actor?: { id: string; name: string } | null,
): Promise<{ payment: Payment | null; changed: boolean }> {
  let payment = event.paymentId ? await getPaymentById(event.paymentId) : null;
  if (!payment && event.providerRef) {
    const all = await listPayments();
    payment = all.find((p) => p.providerRef === event.providerRef) ?? null;
  }
  if (!payment) return { payment: null, changed: false };

  if (event.type === "paid") {
    if (payment.status === "paid" || payment.status === "refunded") {
      return { payment, changed: false };
    }
    const updated = await patchPayment(payment.id, {
      status: "paid",
      paidAt: payment.paidAt ?? new Date().toISOString(),
      providerRef: payment.providerRef ?? event.providerRef,
    });
    if (!updated) return { payment, changed: false };
    await syncEntityStatus(updated, "paid");
    await logAudit(actor ?? null, "payment.paid", "payment", updated.id, {
      ref: updated.ref,
      method: updated.method,
      amount: String(updated.amount),
      ...(event.eventId ? { eventId: event.eventId } : {}),
    });
    await notifyOpsPaymentPaid(updated).catch((err) =>
      console.error("[payments] Ops notification failed:", err),
    );
    await notifyCustomerPaymentReceived(updated).catch((err) =>
      console.error("[payments] Customer receipt failed:", err),
    );
    return { payment: updated, changed: true };
  }

  if (event.type === "failed" || event.type === "expired") {
    if (payment.status !== "pending") return { payment, changed: false };
    const updated = await patchPayment(payment.id, { status: event.type });
    if (!updated) return { payment, changed: false };
    await syncEntityStatus(updated, event.type);
    await logAudit(actor ?? null, `payment.${event.type}`, "payment", updated.id, {
      ref: updated.ref,
      ...(event.eventId ? { eventId: event.eventId } : {}),
    });
    return { payment: updated, changed: true };
  }

  // refunded
  if (payment.status !== "paid") return { payment, changed: false };
  const updated = await patchPayment(payment.id, {
    status: "refunded",
    refundedAt: new Date().toISOString(),
  });
  if (!updated) return { payment, changed: false };
  await syncEntityStatus(updated, "refunded");
  await logAudit(actor ?? null, "payment.refunded", "payment", updated.id, {
    ref: updated.ref,
    ...(event.eventId ? { eventId: event.eventId } : {}),
  });
  return { payment: updated, changed: true };
}

/** Staff recorded an offline/manual collection — same transition as a webhook. */
export async function markPaymentPaid(
  payment: Payment,
  actor: { id: string; name: string },
): Promise<{ payment: Payment; changed: boolean }> {
  const result = await applyPaymentEvent({ type: "paid", paymentId: payment.id }, actor);
  return { payment: result.payment ?? payment, changed: result.changed };
}

/** Refund a paid payment. Online providers are asked first; manual needs none. */
export async function refundPayment(
  payment: Payment,
  actor: { id: string; name: string },
): Promise<{ payment: Payment; changed: boolean }> {
  if (payment.status !== "paid") {
    throw new Error("Only a paid payment can be refunded");
  }
  if (payment.method !== "manual") {
    const provider = getProvider(payment.method);
    if (!provider || !provider.configured()) {
      throw new Error(
        `Refund needs ${payment.method} credentials (missing: ${
          provider?.missingConfig().join(", ") ?? "provider"
        })`,
      );
    }
    const result = await provider.refund(payment);
    if (!result.ok) throw new Error("The payment provider rejected the refund");
  }
  const result = await applyPaymentEvent({ type: "refunded", paymentId: payment.id }, actor);
  return { payment: result.payment ?? payment, changed: result.changed };
}

