import nodemailer from "nodemailer";
import type { Submission } from "./types";
import { submissionTypeLabels } from "./types";
import { SITE } from "./site";
import { formatUGX } from "./pricing";

function isEmailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
}

function buildLeadSummary(submission: Submission) {
  const lines = [
    `New ${submissionTypeLabels[submission.type]} from Ignite RV website`,
    ``,
    `Name: ${submission.name}`,
    `Phone: ${submission.phone}`,
    submission.email ? `Email: ${submission.email}` : null,
    `Role: ${submission.role}`,
    submission.message ? `Message: ${submission.message}` : null,
    submission.metadata
      ? `Details: ${JSON.stringify(submission.metadata)}`
      : null,
    ``,
    `View in dashboard: ${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/dashboard`,
  ].filter(Boolean);
  return lines.join("\n");
}

export async function sendLeadEmail(submission: Submission) {
  if (!isEmailConfigured()) {
    console.info("[notifications] Email not configured, skipping SMTP");
    return { sent: false, reason: "not_configured" };
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const to = process.env.NOTIFY_EMAIL ?? process.env.SMTP_USER!;
  const text = buildLeadSummary(submission);

  await transporter.sendMail({
    from: process.env.SMTP_FROM ?? `Ignite RV <${process.env.SMTP_USER}>`,
    to,
    subject: `🔥 New lead: ${submission.name} — ${submissionTypeLabels[submission.type]}`,
    text,
    html: `<pre style="font-family:sans-serif;line-height:1.6">${escapeHtml(text).replace(/\n/g, "<br>")}</pre>`,
  });

  return { sent: true };
}

export async function sendLeadWhatsApp(submission: Submission) {
  const text = buildLeadSummary(submission);

  // Option 1: Twilio WhatsApp API
  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_WHATSAPP_FROM
  ) {
    const auth = Buffer.from(
      `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`,
    ).toString("base64");
    const to = process.env.NOTIFY_WHATSAPP ?? SITE.whatsapp;
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          From: process.env.TWILIO_WHATSAPP_FROM,
          To: `whatsapp:+${to.replace(/\D/g, "")}`,
          Body: text.slice(0, 1500),
        }),
      },
    );
    if (!res.ok) {
      console.error("[notifications] Twilio WhatsApp failed", await res.text());
      return { sent: false, reason: "twilio_error" };
    }
    return { sent: true, channel: "twilio" };
  }

  // Option 2: CallMeBot (free — set CALLMEBOT_API_KEY + NOTIFY_WHATSAPP)
  if (process.env.CALLMEBOT_API_KEY) {
    const phone = process.env.NOTIFY_WHATSAPP ?? SITE.whatsapp;
    const url = `https://api.callmebot.com/whatsapp.php?phone=${phone}&text=${encodeURIComponent(text.slice(0, 1400))}&apikey=${process.env.CALLMEBOT_API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) {
      console.error("[notifications] CallMeBot failed", await res.text());
      return { sent: false, reason: "callmebot_error" };
    }
    return { sent: true, channel: "callmebot" };
  }

  console.info(
    "[notifications] WhatsApp not configured. Set TWILIO_* or CALLMEBOT_API_KEY",
  );
  return { sent: false, reason: "not_configured" };
}

export async function notifyNewLead(submission: Submission) {
  const [email, whatsapp] = await Promise.allSettled([
    sendLeadEmail(submission),
    sendLeadWhatsApp(submission),
  ]);

  return {
    email: email.status === "fulfilled" ? email.value : { sent: false },
    whatsapp:
      whatsapp.status === "fulfilled" ? whatsapp.value : { sent: false },
  };
}

// ── Customer-facing emails (order/booking confirmations, payment receipts) ──

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

/**
 * Send a customer email (confirmation, receipt). Best-effort: returns
 * `{ sent: false, reason }` when SMTP is not configured or the send fails, so
 * callers never fail because of email.
 */
export async function sendEmail(input: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ sent: boolean; reason?: string }> {
  if (!isEmailConfigured() || !input.to) {
    return { sent: false, reason: "not_configured" };
  }
  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM ?? `Ignite RV <${process.env.SMTP_USER}>`,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: `<pre style="font-family:sans-serif;line-height:1.6">${escapeHtml(input.text).replace(/\n/g, "<br>")}</pre>`,
    });
    return { sent: true };
  } catch (err) {
    console.error("[notifications] Email failed:", err);
    return { sent: false, reason: "smtp_error" };
  }
}

export function sendCustomerEmail(input: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ sent: boolean; reason?: string }> {
  return sendEmail(input);
}

/** WhatsApp via Twilio to an arbitrary number (used to alert a mechanic). */
export async function sendWhatsApp(
  to: string,
  text: string,
): Promise<{ sent: boolean; reason?: string }> {
  if (!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_WHATSAPP_FROM)) {
    return { sent: false, reason: "not_configured" };
  }
  try {
    const auth = Buffer.from(
      `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`,
    ).toString("base64");
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          From: process.env.TWILIO_WHATSAPP_FROM,
          To: `whatsapp:+${to.replace(/\D/g, "")}`,
          Body: text.slice(0, 1500),
        }),
      },
    );
    if (!res.ok) {
      console.error("[notifications] Twilio WhatsApp failed", await res.text());
      return { sent: false, reason: "twilio_error" };
    }
    return { sent: true };
  } catch (err) {
    console.error("[notifications] WhatsApp failed:", err);
    return { sent: false, reason: "twilio_error" };
  }
}

export function buildMechanicBookingRequestEmail(input: {
  mechanicName: string;
  garage: string;
  customerName: string;
  phone: string;
  vehicle: string;
  serviceType: string;
  preferredDate: string;
  preferredTime: string;
  serviceLocation: string;
  notes?: string;
  reference: string;
}): { subject: string; text: string } {
  const lines = [
    `Hi ${input.mechanicName || "there"},`,
    ``,
    `You have a new booking request ${input.reference} on Ignite RV.`,
    ``,
    `Customer: ${input.customerName} (${input.phone})`,
    `Vehicle: ${input.vehicle}`,
    `Service: ${input.serviceType}`,
    `When: ${input.preferredDate} (${input.preferredTime})`,
    `Location: ${input.serviceLocation}`,
    input.notes ? `Notes: ${input.notes}` : null,
    ``,
    `Open the Requests tab in your partner portal to confirm the price and time, or decline:`,
    `${appUrl()}/partner`,
    ``,
    `Ignite RV · ${SITE.phoneDisplay}`,
  ].filter((line): line is string => line !== null);
  return {
    subject: `New booking request ${input.reference} — ${input.serviceType}`,
    text: lines.join("\n"),
  };
}

export function buildOrderConfirmationEmail(input: {
  name: string;
  orderRef: string;
  items: { name: string; quantity: number; lineTotal: number }[];
  total: number;
  fulfilment: string;
  deliveryAddress?: string;
  paymentRef?: string;
  paymentAmount?: number;
  instructions?: string;
  redirectUrl?: string;
}): { subject: string; text: string } {
  const lines = [
    `Hi ${input.name || "there"},`,
    ``,
    `Thanks for your order ${input.orderRef} with Ignite RV.`,
    ``,
    ...input.items.map((i) => `- ${i.quantity}× ${i.name} — ${formatUGX(i.lineTotal)}`),
    `Total: ${formatUGX(input.total)}`,
    `Fulfilment: ${
      input.fulfilment === "delivery"
        ? `Delivery${input.deliveryAddress ? ` to ${input.deliveryAddress}` : ""}`
        : "Pick up at Nakawa"
    }`,
    ``,
    input.paymentRef
      ? `Payment reference: ${input.paymentRef} (${formatUGX(
          input.paymentAmount ?? input.total,
        )})`
      : null,
    input.redirectUrl
      ? `Pay online: ${input.redirectUrl}`
      : (input.instructions ?? null),
    ``,
    `We'll call you to confirm stock and the final total.`,
    `Track your order: ${appUrl()}/account?tab=orders`,
    ``,
    `Ignite RV · ${SITE.phoneDisplay}`,
  ].filter((line): line is string => line !== null);
  return {
    subject: `Order ${input.orderRef} received — Ignite RV`,
    text: lines.join("\n"),
  };
}

export function buildBookingConfirmationEmail(input: {
  name: string;
  ref: string;
  itemName: string;
  startDate: string;
  endDate: string;
  days: number;
  total: number;
  deposit: number;
  paymentRef?: string;
  paymentAmount?: number;
  instructions?: string;
  redirectUrl?: string;
}): { subject: string; text: string } {
  const lines = [
    `Hi ${input.name || "there"},`,
    ``,
    `We've received your booking request ${input.ref} for the ${input.itemName}.`,
    `Dates: ${input.startDate} to ${input.endDate} (${input.days} day${
      input.days === 1 ? "" : "s"
    })`,
    `Estimated total: ${formatUGX(input.total)}${
      input.deposit > 0 ? ` + ${formatUGX(input.deposit)} refundable deposit` : ""
    }`,
    ``,
    input.paymentRef
      ? `Payment reference: ${input.paymentRef} (${formatUGX(
          input.paymentAmount ?? input.total + input.deposit,
        )})`
      : null,
    input.redirectUrl
      ? `Pay online: ${input.redirectUrl}`
      : (input.instructions ?? null),
    ``,
    `Our team will confirm availability and payment by phone.`,
    `Track your booking: ${appUrl()}/account?tab=bookings`,
    ``,
    `Ignite RV · ${SITE.phoneDisplay}`,
  ].filter((line): line is string => line !== null);
  return {
    subject: `Booking ${input.ref} received — ${input.itemName}`,
    text: lines.join("\n"),
  };
}

export function buildPaymentReceiptEmail(input: {
  name: string;
  ref: string;
  amount: number;
  description?: string;
  entityType: string;
  entityRef: string;
}): { subject: string; text: string } {
  const lines = [
    `Hi ${input.name || "there"},`,
    ``,
    `We've received your payment ${input.ref} of ${formatUGX(input.amount)}.`,
    input.description ? `For: ${input.description}` : null,
    `Reference: ${input.entityType} ${input.entityRef}`,
    ``,
    `Thank you — your payment is confirmed.`,
    `View your account: ${appUrl()}/account`,
    ``,
    `Ignite RV · ${SITE.phoneDisplay}`,
  ].filter((line): line is string => line !== null);
  return {
    subject: `Payment ${input.ref} received — Ignite RV`,
    text: lines.join("\n"),
  };
}
