import type { Payment, PaymentMethod } from "@/lib/types";

export type CheckoutRequest = {
  payment: Payment;
  description: string;
  customer: { name: string; email?: string; phone: string };
  /** Where the provider sends the customer after a successful payment. */
  returnUrl: string;
  cancelUrl: string;
};

export type CheckoutResult = {
  /** Provider-side reference (Stripe Checkout Session id, MoMo transaction id). */
  providerRef?: string;
  /** Hosted checkout page to redirect the customer to. */
  redirectUrl?: string;
  /** Copy shown when no redirect happens (pay on collection, dial a code…). */
  instructions?: string;
};

export type WebhookEvent = {
  /** Provider event id — used only for logging/idempotency hints. */
  eventId: string;
  /** Our payment id, echoed back by the provider. */
  paymentId?: string;
  providerRef?: string;
  type: "paid" | "failed" | "expired" | "refunded";
};

/**
 * Every payment method implements this. `manual` is the only one that works
 * without credentials; `stripe` activates when its env vars are present; a
 * Mobile Money aggregator adapter (Flutterwave / Pesapal / MTN MoMo) plugs in
 * here once the provider is chosen (see docs §4.6).
 */
export interface PaymentProvider {
  id: PaymentMethod;
  label: string;
  /** True when every env var this provider needs is set. */
  configured(): boolean;
  /** Names of the missing env vars (for logs and diagnostics). */
  missingConfig(): string[];
  createCheckout(req: CheckoutRequest): Promise<CheckoutResult>;
  /** Returns null for a missing/invalid signature or an event we don't handle. */
  verifyWebhook(rawBody: string, headers: Headers): Promise<WebhookEvent | null>;
  refund(payment: Payment): Promise<{ ok: boolean; providerRef?: string }>;
}
