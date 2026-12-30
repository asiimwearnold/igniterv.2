import { readJson, updateJson } from "./json-db";
import type { CustomerNotification } from "./types";

/**
 * Customer notifications: the in-app record of what happened to a customer's
 * orders, rentals, jobs, listings and host applications (finding V2-08).
 *
 * Kept in its own file so staff notifications (`notifications.json`, addressed
 * by role audience) and customer notifications (addressed by customer id) never
 * share a read path. Rows are capped per customer; the newest are kept.
 */
const FILE = "customer-notifications.json";
const MAX_PER_CUSTOMER = 60;

type CustomerNotificationsFile = { notifications: CustomerNotification[] };
const empty = (): CustomerNotificationsFile => ({ notifications: [] });

export async function addCustomerNotification(input: {
  customerId: string;
  kind: string;
  title: string;
  body: string;
  href?: string;
}): Promise<CustomerNotification> {
  const entry: CustomerNotification = {
    ...input,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  await updateJson(FILE, empty, (data) => {
    const mine = [
      ...data.notifications.filter((n) => n.customerId === input.customerId),
      entry,
    ];
    const kept = mine.slice(-MAX_PER_CUSTOMER);
    const others = data.notifications.filter((n) => n.customerId !== input.customerId);
    return { notifications: [...others, ...kept] };
  });
  return entry;
}

export async function listCustomerNotifications(
  customerId: string,
  limit = 40,
): Promise<{ notifications: CustomerNotification[]; unread: number }> {
  const data = await readJson(FILE, empty);
  const mine = data.notifications
    .filter((n) => n.customerId === customerId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { notifications: mine.slice(0, limit), unread: mine.filter((n) => !n.readAt).length };
}

/** Mark one notification, or every notification of this customer, as read. */
export async function markCustomerNotificationsRead(
  customerId: string,
  id?: string,
): Promise<number> {
  const stamp = new Date().toISOString();
  let changed = 0;
  await updateJson(FILE, empty, (data) => ({
    notifications: data.notifications.map((n) => {
      if (n.customerId !== customerId || n.readAt) return n;
      if (id && n.id !== id) return n;
      changed += 1;
      return { ...n, readAt: stamp };
    }),
  }));
  return changed;
}
