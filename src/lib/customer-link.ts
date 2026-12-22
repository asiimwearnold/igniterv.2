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
 * A record belongs to a customer when it carries their id, or — for guest
 * records created before the customer signed up — when BOTH the email and the
 * phone match. Neither channel is verified at registration, so a single
 * matching field (especially a loose phone tail) must not hand over records
 * that contain another person's details.
 */
export function belongsToCustomer(
  customer: Pick<Customer, "id" | "email" | "phone">,
  record: Identifiable,
): boolean {
  if (record.customerId) return record.customerId === customer.id;
  const email = customer.email.trim().toLowerCase();
  const recordEmail = record.email?.trim().toLowerCase();
  if (!recordEmail || recordEmail !== email) return false;
  const tail = phoneTail(customer.phone);
  return tail.length >= 9 && phoneTail(record.phone) === tail;
}
