import { SITE } from "@/lib/site";
import type { PaymentProvider } from "./types";

/**
 * Default provider — needs no credentials. The order is recorded, the customer
 * gets the reference and pay-on-collection instructions, and staff mark the
 * payment paid from the dashboard once the money is collected.
 */
export const manualProvider: PaymentProvider = {
  id: "manual",
  label: "Pay on collection or delivery",
  configured: () => true,
  missingConfig: () => [],

  async createCheckout({ payment }) {
    return {
      providerRef: payment.ref,
      instructions:
        `Quote reference ${payment.ref} when you pay. Pay on collection or delivery, ` +
        `or send Mobile Money to ${SITE.phoneDisplay} and share the reference with our team. ` +
        `We confirm stock and the final total by phone before pick-up.`,
    };
  },

  // Nothing calls us back — staff mark manual payments paid in the dashboard.
  async verifyWebhook() {
    return null;
  },

  async refund() {
    return { ok: true };
  },
};
