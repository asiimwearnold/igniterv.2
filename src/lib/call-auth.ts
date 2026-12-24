import { getCustomerSessionId, getSessionCustomer } from "./customer-auth";
import { phoneTail } from "./customer-link";
import { getProviderSessionId, getSessionProvider } from "./provider-auth";
import { getAgentSessionId, getSessionAgent } from "./auth";
import { getCustomerById, getCustomers } from "./customers-store";
import { getMechanicById, getMechanicBookingById } from "./mechanics-store";
import { getProviders, isDirectContactActive } from "./providers-store";
import type { SafeProvider } from "./providers-store";
import type { CallParty } from "./calls-store";

/** Throw an error that the call route maps to a specific HTTP status. */
export function callError(message: string, status: number): never {
  const e = new Error(message) as Error & { status: number };
  e.status = status;
  throw e;
}

export async function getCustomerParty(): Promise<CallParty | null> {
  const c = await getSessionCustomer().catch(() => null);
  return c ? { role: "customer", id: c.id, name: c.name } : null;
}

export async function getProviderParty(): Promise<CallParty | null> {
  const p = await getSessionProvider().catch(() => null);
  return p ? { role: "provider", id: p.id, name: p.businessName } : null;
}

export async function getStaffParty(): Promise<CallParty | null> {
  const a = await getSessionAgent().catch(() => null);
  return a ? { role: "staff", id: a.id, name: a.name } : null;
}

/**
 * Poll-friendly identities: role + id straight from the session tokens, no DB
 * read. The incoming-call poller only needs to match a ringing session to a
 * party, so resolving the full customer/provider/agent record every 3s is
 * wasted work. Returns every identity present (a browser may hold several).
 */
export async function getSessionPartyIds(): Promise<
  { role: "customer" | "provider" | "staff"; id: string }[]
> {
  const ids: { role: "customer" | "provider" | "staff"; id: string }[] = [];
  const cid = await getCustomerSessionId();
  if (cid) ids.push({ role: "customer", id: cid });
  const pid = await getProviderSessionId();
  if (pid) ids.push({ role: "provider", id: pid });
  const aid = await getAgentSessionId();
  if (aid) ids.push({ role: "staff", id: aid });
  return ids;
}

/** Fully resolve every identity present on the request (used by call [id] routes). */
export async function getRequestParties(): Promise<CallParty[]> {
  const parties: CallParty[] = [];
  const c = await getCustomerParty().catch(() => null);
  if (c) parties.push(c);
  const p = await getProviderParty().catch(() => null);
  if (p) parties.push(p);
  const a = await getStaffParty().catch(() => null);
  if (a) parties.push(a);
  return parties;
}

/** Staff → customer: any registered customer account. */
export async function resolveClientTarget(customerId: string): Promise<CallParty> {
  const customer = await getCustomerById(customerId);
  if (!customer) callError("Customer not found", 404);
  return { role: "customer", id: customer.id, name: customer.name };
}

/** Customer → mechanic: only for a subscribed, live mechanic partner. */
export async function resolveMechanicTarget(
  mechanicId: string,
): Promise<CallParty> {
  const mechanic = await getMechanicById(mechanicId);
  if (!mechanic) callError("Mechanic not found", 404);
  const providers = await getProviders();
  const provider = providers.find(
    (p) => p.kind === "mechanic" && p.publishedId === mechanic.id,
  );
  if (!provider) callError("This garage isn't available for direct calls", 403);
  if (!isDirectContactActive(provider)) {
    callError("This garage only receives jobs through Ignite RV", 402);
  }
  return { role: "provider", id: provider.id, name: provider.businessName };
}

/** Mechanic → customer: only for a booking assigned to this mechanic. */
export async function resolveCustomerTarget(
  provider: SafeProvider,
  bookingId: string,
): Promise<CallParty> {
  const booking = await getMechanicBookingById(bookingId);
  if (!booking || booking.mechanicId !== provider.publishedId) {
    callError("Booking not found", 404);
  }

  let customer = booking.customerId ? await getCustomerById(booking.customerId) : null;

  // A client may have booked as a guest and created their account afterwards.
  // Resolve by the same strict email + phone-tail rule used to claim guest
  // records, so a newly-created account is still callable.
  if (!customer && booking.email) {
    const email = booking.email.trim().toLowerCase();
    const tail = phoneTail(booking.phone);
    if (tail.length >= 9) {
      const customers = await getCustomers();
      customer =
        customers.find((c) => {
          if (c.email.trim().toLowerCase() !== email) return false;
          return phoneTail(c.phone) === tail;
        }) ?? null;
    }
  }

  if (!customer) callError("That customer has no Ignite RV account", 409);
  return { role: "customer", id: customer.id, name: customer.name };
}
