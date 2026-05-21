import nodemailer from "nodemailer";
import type { Submission } from "./types";
import { submissionTypeLabels } from "./types";
import { SITE } from "./site";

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
    html: `<pre style="font-family:sans-serif;line-height:1.6">${text.replace(/\n/g, "<br>")}</pre>`,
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
