import { getSessionCustomer } from "./customer-auth";
import { getSessionProvider } from "./provider-auth";
import { getCustomerById } from "./customers-store";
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
  if (!booking.customerId) callError("That customer has no Ignite RV account", 409);
  const customer = await getCustomerById(booking.customerId);
  if (!customer) callError("Customer account not found", 404);
  return { role: "customer", id: customer.id, name: customer.name };
}
