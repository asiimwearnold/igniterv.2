import { manualProvider } from "./manual";
import { stripeProvider } from "./stripe";
import type { PaymentProvider } from "./types";

export type { PaymentProvider, CheckoutRequest, CheckoutResult, WebhookEvent } from "./types";

/**
 * Registered adapters. Mobile Money aggregators (mtn_momo / airtel_money) plug
 * in here once the provider is chosen — see docs §4.6 #3.
 */
const PROVIDERS: Record<string, PaymentProvider> = {
  manual: manualProvider,
  stripe: stripeProvider,
};

export function getProvider(id: string): PaymentProvider | null {
  return PROVIDERS[id.trim().toLowerCase()] ?? null;
}

/** True when the card gateway (Stripe) has its credentials configured. */
export function isCardPaymentsEnabled(): boolean {
  return getProvider("stripe")?.configured() ?? false;
}

/**
 * The provider new payments are created with, from PAYMENTS_PROVIDER (default
 * "manual"). If the selected provider is missing credentials, the app keeps
 * working: it logs a warning and falls back to manual rather than failing
 * checkout.
 */
export function getActiveProvider(): { provider: PaymentProvider; fallback: boolean } {
  const requested = (process.env.PAYMENTS_PROVIDER ?? "manual").trim().toLowerCase();
  const provider = getProvider(requested) ?? manualProvider;
  if (provider.configured()) return { provider, fallback: false };
  console.warn(
    `[payments] ${provider.id} is selected but not configured (missing: ${provider
      .missingConfig()
      .join(", ")}) — falling back to manual payments`,
  );
  return { provider: manualProvider, fallback: true };
}

/** Provider health for startup logs / diagnostics. */
export function paymentProviderStatus(): {
  requested: string;
  active: string;
  fallback: boolean;
  providers: { id: string; configured: boolean; missing: string[] }[];
} {
  const requested = (process.env.PAYMENTS_PROVIDER ?? "manual").trim().toLowerCase();
  const { provider, fallback } = getActiveProvider();
  return {
    requested,
    active: provider.id,
    fallback,
    providers: Object.values(PROVIDERS).map((p) => ({
      id: p.id,
      configured: p.configured(),
      missing: p.missingConfig(),
    })),
  };
}
