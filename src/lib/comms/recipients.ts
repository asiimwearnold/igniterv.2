import { getBookingById } from "@/lib/bookings-store";
import { getCustomerById } from "@/lib/customers-store";
import { getHostApplicationById } from "@/lib/host-store";
import { getMechanicBookingById } from "@/lib/mechanics-store";
import { getOrderById } from "@/lib/orders-store";
import { formatUGX } from "@/lib/pricing";
import { getSellRequestById } from "@/lib/sell-store";
import type { CustomerEntityType } from "@/platform/events";

/**
 * Resolve who should hear about an event, from the aggregate itself.
 *
 * The event only carries ids; the subscriber reads the record and the linked
 * customer account. A record with no customer id (a guest submission) still
 * yields an email recipient when the record captured one, and no in-app row,
 * because there is no account to show it in.
 */
export type Recipient = {
  /** Account to write the in-app notification to (absent for guests). */
  customerId?: string;
  name: string;
  email?: string;
  /** One line of context shown under the title, e.g. "2 items · UGX 145,000". */
  summary: string;
  /** Account tab that shows the record: "/account?tab=orders". */
  href: string;
};

async function customerEmail(customerId?: string): Promise<string | undefined> {
  if (!customerId) return undefined;
  try {
    const customer = await getCustomerById(customerId);
    return customer?.email ?? undefined;
  } catch {
    return undefined;
  }
}

export async function resolveRecipient(
  entityType: CustomerEntityType,
  entityId: string,
): Promise<Recipient | null> {
  switch (entityType) {
    case "order": {
      const order = await getOrderById(entityId);
      if (!order) return null;
      const count = order.items.reduce((n, i) => n + i.quantity, 0);
      return {
        customerId: order.customerId,
        name: order.customerName,
        email: await customerEmail(order.customerId),
        summary: `${count} item${count === 1 ? "" : "s"} · ${formatUGX(order.total)}`,
        href: "/account?tab=orders",
      };
    }
    case "booking": {
      const booking = await getBookingById(entityId);
      if (!booking) return null;
      return {
        customerId: booking.customerId,
        name: booking.customerName,
        email: booking.email ?? (await customerEmail(booking.customerId)),
        summary: `${booking.itemName} · ${booking.startDate} to ${booking.endDate}`,
        href: "/account?tab=bookings",
      };
    }
    case "job": {
      const job = await getMechanicBookingById(entityId);
      if (!job) return null;
      return {
        customerId: job.customerId,
        name: job.customerName,
        email: job.email ?? (await customerEmail(job.customerId)),
        summary: `${job.serviceType} · ${job.preferredDate} ${job.preferredTime}`,
        href: "/account?tab=services",
      };
    }
    case "listing": {
      const listing = await getSellRequestById(entityId);
      if (!listing) return null;
      return {
        customerId: listing.customerId,
        name: listing.sellerName,
        email: listing.email ?? (await customerEmail(listing.customerId)),
        summary: `${listing.name} · ${listing.price}`,
        href: "/account?tab=sell",
      };
    }
    case "host": {
      const host = await getHostApplicationById(entityId);
      if (!host) return null;
      return {
        customerId: host.customerId,
        name: host.ownerName,
        email: host.email ?? (await customerEmail(host.customerId)),
        summary: `${host.carName} · ${formatUGX(host.expectedDailyRate)}/day`,
        href: "/account?tab=host",
      };
    }
    default:
      return null;
  }
}
