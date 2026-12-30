import { logAudit } from "@/lib/audit";
import { createStaffNotification, hrefForSubmissionType } from "@/lib/notifications-store";
import { getSubmissions, markSubmissionEscalated } from "@/lib/store";
import { submissionTypeLabels, type SubmissionType } from "@/lib/types";

/**
 * sla:escalate (phase M2, finding V2-20).
 *
 * The v1.0 plan sets a first-contact SLA per ticket type (ops queues 2 hours,
 * sales pool 4 hours) but nothing measured it: a new ticket could sit untouched
 * with no signal. This sweep escalates a ticket that is still `new` past its
 * SLA to admin once, and stamps `slaEscalatedAt` so it never repeats.
 *
 * The clock starts at `createdAt`. A ticket that was contacted (status moved
 * on) never escalates.
 */
const OPS_SLA_HOURS = 2;
const SALES_SLA_HOURS = 4;

const OPS_TYPES: SubmissionType[] = [
  "order",
  "sell_item",
  "host_application",
  "provider_application",
  "mechanic_booking",
  "rental_booking",
  "license_help",
];

export function slaHoursFor(type: SubmissionType): number {
  return OPS_TYPES.includes(type) ? OPS_SLA_HOURS : SALES_SLA_HOURS;
}

export async function slaEscalate(
  now: Date,
): Promise<{ processed: number; detail?: string }> {
  const submissions = await getSubmissions();
  let processed = 0;

  for (const ticket of submissions) {
    if (ticket.status !== "new" || ticket.slaEscalatedAt) continue;
    const ageHours = (now.getTime() - new Date(ticket.createdAt).getTime()) / 3_600_000;
    const sla = slaHoursFor(ticket.type);
    if (ageHours < sla) continue;

    const stamped = await markSubmissionEscalated(ticket.id, now.toISOString());
    if (!stamped) continue;

    await createStaffNotification({
      audience: "admin",
      title: "Ticket past SLA",
      body: `${submissionTypeLabels[ticket.type]} from ${ticket.name} has waited ${Math.floor(ageHours)}h with no first contact (SLA ${sla}h).`,
      href: hrefForSubmissionType(ticket.type),
      entityType: "submission",
      entityId: ticket.id,
    }).catch((err) => console.error("[jobs] sla:escalate notification failed:", err));

    await logAudit(null, "ticket.sla_escalated", "submission", ticket.id, {
      type: ticket.type,
      ageHours: String(Math.floor(ageHours)),
      slaHours: String(sla),
    }).catch((err) => console.error("[jobs] sla:escalate audit failed:", err));

    processed += 1;
  }

  return {
    processed,
    detail: processed ? `escalated ${processed} ticket(s) past SLA` : undefined,
  };
}
