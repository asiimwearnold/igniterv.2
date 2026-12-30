import type { EventType, PlatformEvent } from "@/platform/events";
import type { Recipient } from "./recipients";

/**
 * Customer message templates (finding V2-08).
 *
 * One function from event to words, so the in-app row and the email always say
 * the same thing. Add a line here when a new customer-facing event is emitted;
 * `CUSTOMER_EVENT_TYPES` below is the list the subscriber listens for.
 */
export type CustomerMessage = {
  title: string;
  body: string;
  emailSubject: string;
  emailText: string;
};

export const CUSTOMER_EVENT_TYPES: EventType[] = [
  "order.confirmed",
  "order.ready",
  "order.completed",
  "order.cancelled",
  "booking.confirmed",
  "booking.started",
  "booking.completed",
  "booking.cancelled",
  "job.accepted",
  "job.declined",
  "job.in_progress",
  "job.completed",
  "job.cancelled",
  "listing.published",
  "listing.rejected",
  "listing.unpublished",
  "host.approved",
  "host.rejected",
];

function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

export function messageFor(event: PlatformEvent, recipient: Recipient): CustomerMessage | null {
  const reason = event.meta?.note ?? event.meta?.reason;
  const summary = recipient.summary;

  let title = "";
  let body = "";
  switch (event.type) {
    case "order.confirmed":
      title = "Order confirmed";
      body = `Your order is confirmed (${summary}). We will let you know when it is ready for collection or delivery.`;
      break;
    case "order.ready":
      title = "Order ready";
      body = `Your order is ready (${summary}). Collect it at Nakawa, or wait for the delivery you chose.`;
      break;
    case "order.completed":
      title = "Order completed";
      body = `Your order is complete (${summary}). Thank you for shopping with Ignite RV.`;
      break;
    case "order.cancelled":
      title = "Order cancelled";
      body = `Your order was cancelled (${summary}). Any parts held for it are back on sale, and an unpaid payment is closed.`;
      break;
    case "booking.confirmed":
      title = "Rental confirmed";
      body = `Your rental is confirmed: ${summary}. Pick-up details are in your account.`;
      break;
    case "booking.started":
      title = "Rental started";
      body = `Your rental has started: ${summary}.`;
      break;
    case "booking.completed":
      title = "Rental completed";
      body = `Your rental is complete: ${summary}. The refundable deposit is released after the return inspection.`;
      break;
    case "booking.cancelled":
      title = "Rental cancelled";
      body = `Your rental was cancelled: ${summary}.${reason ? ` ${reason}.` : ""}`;
      break;
    case "job.accepted":
      title = "Mechanic confirmed your booking";
      body = `The garage accepted your service request: ${summary}. They will call you to agree the time and price.`;
      break;
    case "job.declined":
      title = "Mechanic unavailable";
      body = `The garage could not take your service request: ${summary}. The team will offer you another garage or time.`;
      break;
    case "job.in_progress":
      title = "Service started";
      body = `Your vehicle is being worked on: ${summary}.`;
      break;
    case "job.completed":
      title = "Service completed";
      body = `Your service is complete: ${summary}. The repair report is in your account.`;
      break;
    case "job.cancelled":
      title = "Service booking cancelled";
      body = `Your service booking was cancelled: ${summary}.`;
      break;
    case "listing.published":
      title = "Your listing is live";
      body = `Your listing is published: ${summary}. Buyers can find it on the shop from now.`;
      break;
    case "listing.rejected":
      title = "Your listing was not approved";
      body = `We could not publish ${summary}.${reason ? ` Reason: ${reason}.` : ""} Update the details and resubmit.`;
      break;
    case "listing.unpublished":
      title = "Your listing was taken down";
      body = `Your listing is no longer on the shop: ${summary}.`;
      break;
    case "host.approved":
      title = "Your car is approved";
      body = `Your host application was approved: ${summary}. The car is now listed for rent.`;
      break;
    case "host.rejected":
      title = "Host application not approved";
      body = `Your host application was not approved: ${summary}.${reason ? ` Reason: ${reason}.` : ""}`;
      break;
    default:
      return null;
  }

  const emailSubject = `${title} · Ignite RV`;
  const emailText = [
    title,
    "",
    body,
    "",
    `View it in your account: ${appUrl()}${recipient.href}`,
    "",
    "Ignite RV, Nakawa, Kampala",
  ].join("\n");

  return { title, body, emailSubject, emailText };
}
