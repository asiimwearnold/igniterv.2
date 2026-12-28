import { phoneTail } from "./customer-link";
import { getCustomerById, getCustomers } from "./customers-store";
import { getProviderByCustomerId, getProviderById, getProviders } from "./providers-store";
import type { ProviderKind, ProviderStatus, Purpose, Submission } from "./types";

/**
 * Who the submitter actually is, decoupled from the request type. A single
 * account can act across roles (a driving-school student can sell a car, a
 * mechanic partner can buy one), so the dashboard needs both facets: the
 * request type (from `Submission.type`) and the account identity (here).
 */
export type AccountContext = {
  /** Account / contact name (customer name, or partner business name). */
  name?: string;
  /** Customer account id: present when the submitter has (or was matched to) a customer account. */
  customerId?: string;
  purposes: Purpose[];
  providerKind?: ProviderKind;
  providerStatus?: ProviderStatus;
  providerId?: string;
};

export function isPartnerAccount(ctx: AccountContext | null | undefined): boolean {
  return Boolean(ctx?.providerKind);
}

export async function resolveAccountContext(
  submission: Submission,
): Promise<AccountContext | undefined> {
  const asCustomer = async (customerId: string): Promise<AccountContext | undefined> => {
    const customer = await getCustomerById(customerId);
    if (!customer) return undefined;
    const provider = await getProviderByCustomerId(customer.id).catch(() => null);
    return {
      name: customer.name,
      customerId: customer.id,
      purposes: customer.purposes ?? [],
      providerKind: provider?.kind,
      providerStatus: provider?.status,
      providerId: provider?.id,
    };
  };

  if (submission.customerId) {
    const ctx = await asCustomer(submission.customerId);
    if (ctx) return ctx;
  }

  // Partner application / reseller listing: resolve the provider directly.
  if (submission.type === "provider_application" && submission.metadata?.providerId) {
    const provider = await getProviderById(submission.metadata.providerId).catch(
      () => null,
    );
    if (provider) {
      const purposes = provider.customerId
        ? (await getCustomerById(provider.customerId).catch(() => null))?.purposes ?? []
        : [];
      return {
        name: provider.businessName,
        customerId: provider.customerId,
        purposes,
        providerKind: provider.kind,
        providerStatus: provider.status,
        providerId: provider.id,
      };
    }
  }

  // Guest record: match by the same strict email + phone-tail rule used when
  // claiming guest records after sign-up.
  const email = submission.email?.trim().toLowerCase();
  if (email) {
    const tail = phoneTail(submission.phone);
    if (tail.length >= 9) {
      const customers = await getCustomers();
      const customer = customers.find(
        (c) => c.email.trim().toLowerCase() === email && phoneTail(c.phone) === tail,
      );
      if (customer) return asCustomer(customer.id);
    }
  }

  return undefined;
}

/**
 * Same result as `resolveAccountContext`, but reads customers and providers
 * once and resolves in memory. Use this for lists: the per-row version is an
 * N+1 (each call is a store round-trip) and made /submissions take ~27s.
 */
export type AccountContextResolver = (submission: Submission) => AccountContext | undefined;

export async function loadAccountContexts(): Promise<AccountContextResolver> {
  const [customers, providers] = await Promise.all([getCustomers(), getProviders()]);
  const customerById = new Map(customers.map((c) => [c.id, c]));
  const providerByCustomer = new Map(
    providers.filter((p) => p.customerId).map((p) => [p.customerId as string, p]),
  );
  const providerById = new Map(providers.map((p) => [p.id, p]));

  const asCustomer = (customerId: string): AccountContext | undefined => {
    const customer = customerById.get(customerId);
    if (!customer) return undefined;
    const provider = providerByCustomer.get(customer.id);
    return {
      name: customer.name,
      customerId: customer.id,
      purposes: customer.purposes ?? [],
      providerKind: provider?.kind,
      providerStatus: provider?.status,
      providerId: provider?.id,
    };
  };

  return (submission) => {
    if (submission.customerId) {
      const ctx = asCustomer(submission.customerId);
      if (ctx) return ctx;
    }

    if (submission.type === "provider_application" && submission.metadata?.providerId) {
      const provider = providerById.get(submission.metadata.providerId);
      if (provider) {
        const purposes = provider.customerId
          ? customerById.get(provider.customerId)?.purposes ?? []
          : [];
        return {
          name: provider.businessName,
          customerId: provider.customerId,
          purposes,
          providerKind: provider.kind,
          providerStatus: provider.status,
          providerId: provider.id,
        };
      }
    }

    const email = submission.email?.trim().toLowerCase();
    if (email) {
      const tail = phoneTail(submission.phone);
      if (tail.length >= 9) {
        const customer = customers.find(
          (c) => c.email.trim().toLowerCase() === email && phoneTail(c.phone) === tail,
        );
        if (customer) return asCustomer(customer.id);
      }
    }

    return undefined;
  };
}

/** Which Leads view (Students / Sales / Fleet) a ticket belongs to. */
export type LeadGroup = "students" | "sales" | "fleet";

const BUYING_PURPOSES = new Set<Purpose>([
  "buy_car",
  "buy_parts",
  "rent",
  "sell",
  "mechanic_service",
]);

export function leadGroupFor(
  ctx: AccountContext | undefined,
  role: Submission["role"],
): LeadGroup {
  const purposes = ctx?.purposes ?? [];
  if (purposes.includes("driving_school") || purposes.includes("license")) {
    return "students";
  }
  if (purposes.includes("host")) return "fleet";
  if (purposes.some((p) => BUYING_PURPOSES.has(p))) return "sales";
  if (role === "student") return "students";
  if (role === "fleet_client" || role === "corporate") return "fleet";
  return "sales";
}
