import { addCustomerNotification } from "@/lib/customer-notifications-store";
import { sendCustomerEmail } from "@/lib/notifications";
import { emit, subscribe, type EventType, type PlatformEvent } from "@/platform/events";
import { resolveRecipient } from "./recipients";
import { CUSTOMER_EVENT_TYPES, messageFor } from "./templates";

/**
 * Customer notifications subscriber (finding V2-08, phase M1).
 *
 * Listens for the customer-facing events and does two things: writes an in-app
 * row for the account "Updates" tab, and sends the matching email when the
 * customer has an address. Ticket sync, payouts and other staff-side effects
 * stay where they are for now; they move onto the same bus in M3.
 *
 * The bus is in-process. `publishCustomerEvent` registers the subscribers before
 * emitting so a route can never emit into an empty list, which is what makes
 * this work in the single-instance deployment. The M2 outbox replaces the
 * in-process delivery when a second instance exists.
 */
let registered = false;

export function ensureCustomerSubscribers(): void {
  if (registered) return;
  registered = true;
  for (const type of CUSTOMER_EVENT_TYPES) subscribe(type, handleCustomerEvent);
}

async function handleCustomerEvent(event: PlatformEvent): Promise<void> {
  if (!event.entityType) return;
  const recipient = await resolveRecipient(event.entityType, event.entityId);
  if (!recipient) return;
  const message = messageFor(event, recipient);
  if (!message) return;

  if (recipient.customerId) {
    await addCustomerNotification({
      customerId: recipient.customerId,
      kind: event.type,
      title: message.title,
      body: message.body,
      href: recipient.href,
    });
  }

  if (recipient.email) {
    // Best effort: sendCustomerEmail returns { sent: false } instead of
    // throwing when SMTP is unconfigured or fails.
    await sendCustomerEmail({
      to: recipient.email,
      subject: message.emailSubject,
      text: message.emailText,
    });
  }
}

/**
 * Publish a customer-facing event. Call this from the transition path (a
 * dashboard route or a partner action), never from a React component.
 */
export async function publishCustomerEvent(input: {
  type: EventType;
  entityType: NonNullable<PlatformEvent["entityType"]>;
  entityId: string;
  actorId?: string;
  meta?: Record<string, string>;
}): Promise<void> {
  ensureCustomerSubscribers();
  await emit({
    type: input.type,
    at: new Date().toISOString(),
    entityId: input.entityId,
    entityType: input.entityType,
    actorId: input.actorId,
    meta: input.meta,
  });
}
