import { updateJson } from "./json-db";
import type { Customer } from "./types";

/** Last 9 digits of a phone number — tolerates +256 / 0 prefixes. */
export function phoneTail(phone: string | undefined): string {
  return String(phone ?? "").replace(/\D/g, "").slice(-9);
}

type Identifiable = {
  customerId?: string;
  email?: string;
  phone?: string;
};

/**
 * A record belongs to a customer when it carries their id, their email, or
 * their phone (last 9 digits). Mirrors how the account overview matches
 * guest records created before the visitor had an account.
 */
export function belongsToCustomer(
  customer: Pick<Customer, "id" | "email" | "phone">,
  record: Identifiable,
): boolean {
  if (record.customerId) return record.customerId === customer.id;
  const email = customer.email.trim().toLowerCase();
  if (record.email && record.email.trim().toLowerCase() === email) return true;
  const tail = phoneTail(customer.phone);
  return tail.length >= 7 && phoneTail(record.phone) === tail;
}

/** Stamp customerId on records matching this customer that don't have one yet. */
export async function claimCustomerRecords(customer: Customer): Promise<number> {
  let claimed = 0;

  const stamp = <T extends Identifiable>(list: T[]): T[] =>
    list.map((record) => {
      if (record.customerId) return record;
      if (!belongsToCustomer(customer, record)) return record;
      claimed += 1;
      return { ...record, customerId: customer.id };
    });

  await updateJson<{ bookings: Identifiable[] }>(
    "bookings.json",
    () => ({ bookings: [] }),
    (data) => ({ bookings: stamp(data.bookings) }),
  );
  await updateJson<{ bookings: Identifiable[] }>(
    "mechanic-bookings.json",
    () => ({ bookings: [] }),
    (data) => ({ bookings: stamp(data.bookings) }),
  );
  await updateJson<{ sellRequests: Identifiable[] }>(
    "sell-requests.json",
    () => ({ sellRequests: [] }),
    (data) => ({ sellRequests: stamp(data.sellRequests) }),
  );
  await updateJson<{ applications: Identifiable[] }>(
    "host-applications.json",
    () => ({ applications: [] }),
    (data) => ({ applications: stamp(data.applications) }),
  );
  await updateJson<{ submissions: Identifiable[]; licenseApplications: Identifiable[] }>(
    "store.json",
    () => ({ submissions: [], licenseApplications: [] }),
    (data) => ({
      submissions: stamp(data.submissions ?? []),
      licenseApplications: stamp(data.licenseApplications ?? []),
    }),
  );

  return claimed;
}
