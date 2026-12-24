import { createHmac, timingSafeEqual } from "node:crypto";
import type { PaymentProvider, WebhookEvent } from "./types";

/**
 * Stripe adapter — talks to the REST API directly (no SDK dependency) so the
 * codebase stays lean. It activates only when both env vars are present:
 *
 *   STRIPE_SECRET_KEY=sk_live_… (or sk_test_…)
 *   STRIPE_WEBHOOK_SECRET=whsec_… (endpoint: /api/payments/webhook/stripe)
 *
 * Note: Stripe does not onboard Ugandan businesses directly, so for UGX mobile
 * money a local aggregator (Flutterwave / Pesapal / MTN MoMo) will implement
 * the same PaymentProvider interface later — nothing else has to change.
 */

const API = "https://api.stripe.com/v1";
const REQUIRED = ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"] as const;
const SIGNATURE_TOLERANCE_SECONDS = 300;

function missingConfig(): string[] {
  return REQUIRED.filter((key) => !process.env[key]?.trim());
}

function secretKey(): string {
  return process.env.STRIPE_SECRET_KEY!.trim();
}

async function stripeFetch(
  path: string,
  init: { method: "GET" | "POST"; form?: URLSearchParams },
): Promise<Record<string, unknown>> {
  const res = await fetch(`${API}${path}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${secretKey()}`,
      ...(init.form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: init.form,
    signal: AbortSignal.timeout(15000),
  });
  const json = (await res.json().catch(() => null)) as
    | Record<string, unknown>
    | null;
  if (!res.ok) {
    const message =
      (json?.error as { message?: string } | undefined)?.message ??
      `HTTP ${res.status}`;
    throw new Error(`Stripe request failed: ${message}`);
  }
  return json ?? {};
}

export const stripeProvider: PaymentProvider = {
  id: "stripe",
  label: "Card or bank payment (Stripe)",
  configured: () => missingConfig().length === 0,
  missingConfig,

  async createCheckout({ payment, description, customer, returnUrl, cancelUrl }) {
    const form = new URLSearchParams();
    form.set("mode", "payment");
    form.set("success_url", returnUrl);
    form.set("cancel_url", cancelUrl);
    form.set("client_reference_id", payment.id);
    form.set("metadata[paymentId]", payment.id);
    form.set("metadata[paymentRef]", payment.ref);
    if (customer.email) form.set("customer_email", customer.email);
    form.set("line_items[0][quantity]", "1");
    form.set("line_items[0][price_data][currency]", "ugx");
    // UGX is a zero-decimal currency: unit_amount is whole shillings.
    form.set(
      "line_items[0][price_data][unit_amount]",
      String(Math.round(payment.amount)),
    );
    form.set(
      "line_items[0][price_data][product_data][name]",
      description.slice(0, 250),
    );

    const session = await stripeFetch("/checkout/sessions", {
      method: "POST",
      form,
    });
    const id = typeof session.id === "string" ? session.id : "";
    const url = typeof session.url === "string" ? session.url : "";
    if (!id || !url) {
      throw new Error("Stripe did not return a checkout URL");
    }
    return { providerRef: id, redirectUrl: url };
  },

  async verifyWebhook(rawBody, headers): Promise<WebhookEvent | null> {
    const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
    if (!secret) return null;

    const header = headers.get("stripe-signature");
    if (!header) return null;

    const parts = header.split(",").map((part) => part.trim());
    const timestamp = parts.find((p) => p.startsWith("t="))?.slice(2);
    const signatures = parts
      .filter((p) => p.startsWith("v1="))
      .map((p) => p.slice(3));
    if (!timestamp || signatures.length === 0) return null;

    const ts = Number(timestamp);
    if (
      !Number.isFinite(ts) ||
      Math.abs(Date.now() / 1000 - ts) > SIGNATURE_TOLERANCE_SECONDS
    ) {
      return null;
    }

    // Stripe signs `${t}.${rawBody}` with HMAC-SHA256.
    const expected = createHmac("sha256", secret)
      .update(`${timestamp}.${rawBody}`)
      .digest("hex");
    const expectedBuf = Buffer.from(expected, "utf8");
    const valid = signatures.some((sig) => {
      const buf = Buffer.from(sig, "utf8");
      return buf.length === expectedBuf.length && timingSafeEqual(buf, expectedBuf);
    });
    if (!valid) return null;

    let event: {
      id?: string;
      type?: string;
      data?: { object?: Record<string, unknown> };
    };
    try {
      event = JSON.parse(rawBody);
    } catch {
      return null;
    }

    const obj = event.data?.object ?? {};
    const metadata = (obj.metadata ?? {}) as Record<string, unknown>;
    const paymentId =
      typeof metadata.paymentId === "string"
        ? metadata.paymentId
        : typeof obj.client_reference_id === "string"
          ? obj.client_reference_id
          : undefined;
    const providerRef = typeof obj.id === "string" ? obj.id : undefined;

    const base = {
      eventId: typeof event.id === "string" ? event.id : "",
      paymentId,
      providerRef,
    };

    switch (event.type) {
      case "checkout.session.completed":
        // Delayed payment methods complete the session before funds settle.
        if (obj.payment_status && obj.payment_status !== "paid") return null;
        return { ...base, type: "paid" };
      case "checkout.session.async_payment_succeeded":
        return { ...base, type: "paid" };
      case "checkout.session.async_payment_failed":
        return { ...base, type: "failed" };
      case "checkout.session.expired":
        return { ...base, type: "expired" };
      default:
        return null;
    }
  },

  async refund(payment) {
    if (!payment.providerRef) return { ok: false };
    // Checkout Session id → PaymentIntent → refund.
    const session = await stripeFetch(
      `/checkout/sessions/${encodeURIComponent(payment.providerRef)}`,
      { method: "GET" },
    );
    const paymentIntent =
      typeof session.payment_intent === "string" ? session.payment_intent : "";
    if (!paymentIntent) return { ok: false };
    const form = new URLSearchParams();
    form.set("payment_intent", paymentIntent);
    const refund = await stripeFetch("/refunds", { method: "POST", form });
    return {
      ok: typeof refund.id === "string",
      providerRef: typeof refund.id === "string" ? refund.id : undefined,
    };
  },
};
