"use client";

import type { BoardActionId, BoardItem, BoardQueue, BoardStage } from "@/lib/board";
import type { InspectionInput } from "@/lib/inspection-standard";

export type ActionForm =
  | "none"
  | "confirm"
  | "note"
  | "inspection"
  | "repair"
  | "stage"
  | "assign"
  | "enrollment";

export type ActionMeta = {
  label: string;
  tone: "primary" | "default" | "danger";
  form: ActionForm;
  hint?: string;
  confirm?: string;
};

const A = (
  label: string,
  tone: ActionMeta["tone"],
  form: ActionForm,
  extra: Pick<ActionMeta, "hint" | "confirm"> = {},
): ActionMeta => ({ label, tone, form, ...extra });

export const ACTION_META: Record<BoardActionId, ActionMeta> = {
  lead_contact: A("Mark contacted", "primary", "none"),
  lead_qualify: A("Mark qualified", "default", "none"),
  lead_close: A("Close lead", "danger", "none"),
  lead_reopen: A("Reopen lead", "default", "none"),
  lead_assign: A("Assign owner", "default", "assign"),
  sell_publish: A("Publish listing", "primary", "inspection", {
    hint: "Record the inspection checklist to publish this listing.",
  }),
  sell_reject: A("Reject request", "danger", "note", { hint: "Reason shown to the seller (optional)." }),
  sell_unpublish: A("Unpublish listing", "danger", "confirm", {
    confirm: "Take this listing off the marketplace?",
  }),
  sell_close: A("Mark swap handled", "primary", "note"),
  host_approve: A("Approve host car", "primary", "inspection", {
    hint: "Inspection is required before the car goes live for rent.",
  }),
  host_reject: A("Reject application", "danger", "note"),
  partner_approve: A("Approve partner", "primary", "confirm", {
    confirm: "Approve this partner and publish the profile?",
  }),
  partner_reject: A("Reject application", "danger", "note"),
  partner_delete: A("Delete partner account", "danger", "confirm", {
    confirm: "Delete this partner account permanently?",
  }),
  partner_subscribe: A("Activate Direct plan (1 month)", "default", "none"),
  partner_unsubscribe: A("Cancel Direct plan", "danger", "confirm", {
    confirm: "Cancel this partner's Direct subscription?",
  }),
  booking_confirm: A("Confirm booking", "primary", "none"),
  booking_start: A("Start rental", "primary", "none"),
  booking_complete: A("Complete booking", "primary", "none"),
  booking_cancel: A("Cancel booking", "danger", "confirm", {
    confirm: "Cancel this booking? An unpaid payment record expires automatically.",
  }),
  mechanic_confirm: A("Confirm job", "primary", "none"),
  mechanic_start: A("Start job", "primary", "none"),
  mechanic_complete: A("Complete job", "primary", "repair", {
    hint: "Completion needs the repair report and post-repair inspection.",
  }),
  mechanic_cancel: A("Cancel job", "danger", "confirm", { confirm: "Cancel this mechanic job?" }),
  order_confirm: A("Confirm order", "primary", "none"),
  order_ready: A("Mark ready", "primary", "none"),
  order_complete: A("Complete order", "primary", "confirm", {
    confirm: "Complete this order? Vendor payouts are created for reseller items.",
  }),
  order_cancel: A("Cancel order", "danger", "confirm", {
    confirm: "Cancel this order? Reserved stock is restored and an unpaid payment expires.",
  }),
  licence_stage: A("Update license stage", "primary", "stage"),
  payout_approve: A("Approve payout", "primary", "none"),
  payout_paid: A("Mark payout paid", "primary", "confirm", {
    confirm: "Record this payout as transferred?",
  }),
  payment_mark_paid: A("Confirm payment received", "primary", "none"),
  enrollment_status: A("Change enrolment status", "default", "enrollment"),
  enrollment_step: A("Sign off next step", "primary", "none"),
};

const PRIMARY: Record<BoardQueue, BoardActionId[]> = {
  lead: ["lead_contact", "lead_qualify", "lead_reopen"],
  sell_request: ["sell_publish", "sell_unpublish"],
  host: ["host_approve"],
  partner: ["partner_approve", "partner_subscribe"],
  rental: ["booking_confirm", "booking_start", "booking_complete"],
  mechanic: ["mechanic_confirm", "mechanic_start", "mechanic_complete"],
  order: ["order_confirm", "order_ready", "order_complete"],
  licence: ["licence_stage"],
  payout: ["payout_approve", "payout_paid"],
  enrollment: ["enrollment_step"],
};

/** The one action the card surfaces as its button (the rest live behind ⋯). */
export function primaryAction(item: BoardItem): BoardActionId | null {
  if (item.stage === "waiting") {
    for (const id of ["payment_mark_paid", "payout_approve", "payout_paid"] as BoardActionId[]) {
      if (item.actions.includes(id)) return id;
    }
  }
  for (const id of PRIMARY[item.queue]) {
    if (item.actions.includes(id)) return id;
  }
  return null;
}

/** Which action a drop onto `stage` means, or null when that column is illegal. */
export function dropAction(item: BoardItem, stage: BoardStage): BoardActionId | null {
  if (stage === item.stage) return null;
  let id: BoardActionId | null = null;
  switch (item.queue) {
    case "lead":
      id =
        stage === "new"
          ? "lead_reopen"
          : stage === "working"
            ? "lead_contact"
            : stage === "done"
              ? "lead_qualify"
              : "lead_close";
      break;
    case "sell_request":
      if (stage === "done") id = "sell_publish";
      else if (stage === "closed") {
        if (item.state === "published") id = "sell_unpublish";
        else if (item.state === "pending") id = item.variant === "swap" ? "sell_close" : "sell_reject";
      }
      break;
    case "host":
      if (stage === "done") id = "host_approve";
      else if (stage === "closed") id = "host_reject";
      break;
    case "partner":
      if (stage === "done") id = "partner_approve";
      else if (stage === "closed") id = "partner_reject";
      break;
    case "rental":
      if (stage === "working" || stage === "waiting") id = item.state === "pending" ? "booking_confirm" : null;
      else if (stage === "done") id = item.state === "confirmed" || item.state === "active" ? "booking_complete" : null;
      else if (stage === "closed") id = ["pending", "confirmed", "active"].includes(item.state) ? "booking_cancel" : null;
      break;
    case "mechanic":
      if (stage === "working") id = item.state === "pending" ? "mechanic_confirm" : item.state === "confirmed" ? "mechanic_start" : null;
      else if (stage === "done") id = "mechanic_complete";
      else if (stage === "closed") id = "mechanic_cancel";
      break;
    case "order":
      if (stage === "working") id = item.state === "requested" ? "order_confirm" : item.state === "confirmed" ? "order_ready" : null;
      else if (stage === "waiting") id = "payment_mark_paid";
      else if (stage === "done") id = "order_complete";
      else if (stage === "closed") id = "order_cancel";
      break;
    case "licence":
      id = "licence_stage";
      break;
    case "payout":
      if (stage === "waiting") id = "payout_approve";
      else if (stage === "done") id = "payout_paid";
      break;
    default:
      id = null;
  }
  return id && item.actions.includes(id) ? id : null;
}

export type ActionInput = {
  note?: string;
  inspection?: InspectionInput;
  repair?: { summary: string; parts?: string; cost?: number; inspection?: InspectionInput };
  stage?: string;
  agentId?: string | null;
  enrollmentStatus?: string;
};

type RequestSpec = { url: string; method: "PATCH" | "DELETE"; body?: unknown };

const LEAD_STATUS: Partial<Record<BoardActionId, string>> = {
  lead_contact: "contacted",
  lead_qualify: "qualified",
  lead_close: "closed",
  lead_reopen: "new",
};

function requestFor(action: BoardActionId, item: BoardItem, input: ActionInput): RequestSpec | null {
  const ticketId = item.ticket?.id ?? item.id;
  switch (action) {
    case "lead_contact":
    case "lead_qualify":
    case "lead_close":
    case "lead_reopen":
      return { url: "/api/dashboard/submissions", method: "PATCH", body: { id: ticketId, status: LEAD_STATUS[action] } };
    case "lead_assign":
      return { url: "/api/dashboard/submissions/assign", method: "PATCH", body: { id: ticketId, agentId: input.agentId ?? null } };
    case "sell_publish":
      return { url: "/api/dashboard/sell-requests", method: "PATCH", body: { id: item.id, action: "publish", inspection: input.inspection, note: input.note } };
    case "sell_reject":
      return { url: "/api/dashboard/sell-requests", method: "PATCH", body: { id: item.id, action: "reject", note: input.note } };
    case "sell_unpublish":
      return { url: "/api/dashboard/sell-requests", method: "PATCH", body: { id: item.id, action: "unpublish" } };
    case "sell_close":
      return { url: "/api/dashboard/sell-requests", method: "PATCH", body: { id: item.id, action: "close", note: input.note } };
    case "host_approve":
      return { url: "/api/dashboard/hosts", method: "PATCH", body: { id: item.id, action: "approve", inspection: input.inspection, note: input.note } };
    case "host_reject":
      return { url: "/api/dashboard/hosts", method: "PATCH", body: { id: item.id, action: "reject", note: input.note } };
    case "partner_approve":
      return { url: "/api/dashboard/providers", method: "PATCH", body: { id: item.id, action: "approve" } };
    case "partner_reject":
      return { url: "/api/dashboard/providers", method: "PATCH", body: { id: item.id, action: "reject", note: input.note } };
    case "partner_delete":
      return { url: `/api/dashboard/providers?id=${encodeURIComponent(item.id)}`, method: "DELETE" };
    case "partner_subscribe":
      return { url: "/api/dashboard/providers/subscription", method: "PATCH", body: { id: item.id, action: "activate", months: 1 } };
    case "partner_unsubscribe":
      return { url: "/api/dashboard/providers/subscription", method: "PATCH", body: { id: item.id, action: "cancel" } };
    case "booking_confirm":
      return { url: "/api/dashboard/bookings", method: "PATCH", body: { id: item.id, status: "confirmed" } };
    case "booking_start":
      return { url: "/api/dashboard/bookings", method: "PATCH", body: { id: item.id, status: "active" } };
    case "booking_complete":
      return { url: "/api/dashboard/bookings", method: "PATCH", body: { id: item.id, status: "completed" } };
    case "booking_cancel":
      return { url: "/api/dashboard/bookings", method: "PATCH", body: { id: item.id, status: "cancelled" } };
    case "mechanic_confirm":
      return { url: "/api/dashboard/mechanics/bookings", method: "PATCH", body: { id: item.id, status: "confirmed" } };
    case "mechanic_start":
      return { url: "/api/dashboard/mechanics/bookings", method: "PATCH", body: { id: item.id, status: "in_progress" } };
    case "mechanic_complete":
      return { url: "/api/dashboard/mechanics/bookings", method: "PATCH", body: { id: item.id, status: "completed", repairReport: input.repair } };
    case "mechanic_cancel":
      return { url: "/api/dashboard/mechanics/bookings", method: "PATCH", body: { id: item.id, status: "cancelled" } };
    case "order_confirm":
      return { url: "/api/dashboard/orders", method: "PATCH", body: { id: item.id, status: "confirmed" } };
    case "order_ready":
      return { url: "/api/dashboard/orders", method: "PATCH", body: { id: item.id, status: "ready" } };
    case "order_complete":
      return { url: "/api/dashboard/orders", method: "PATCH", body: { id: item.id, status: "completed" } };
    case "order_cancel":
      return { url: "/api/dashboard/orders", method: "PATCH", body: { id: item.id, status: "cancelled" } };
    case "licence_stage":
      return { url: "/api/dashboard/licenses", method: "PATCH", body: { id: item.id, stage: input.stage, notes: input.note } };
    case "payout_approve":
      return { url: "/api/dashboard/payouts", method: "PATCH", body: { id: item.id, action: "approve" } };
    case "payout_paid":
      return { url: "/api/dashboard/payouts", method: "PATCH", body: { id: item.id, action: "mark_paid" } };
    case "payment_mark_paid":
      if (!item.paymentId) return null;
      return { url: "/api/dashboard/payments", method: "PATCH", body: { id: item.paymentId, action: "mark_paid" } };
    case "enrollment_status":
      return {
        url: `/api/dashboard/enrollments/${encodeURIComponent(item.id)}`,
        method: "PATCH",
        body: { enrollmentStatus: input.enrollmentStatus },
      };
    case "enrollment_step":
      if (!item.nextStepId) return null;
      return {
        url: `/api/dashboard/enrollments/${encodeURIComponent(item.id)}`,
        method: "PATCH",
        body: { stepId: item.nextStepId, stepStatus: "completed" },
      };
    default:
      return null;
  }
}

/** Runs one board action against the same endpoint the owning panel uses. */
export async function runBoardAction(
  action: BoardActionId,
  item: BoardItem,
  input: ActionInput = {},
): Promise<{ ok: boolean; error?: string }> {
  const spec = requestFor(action, item, input);
  if (!spec) return { ok: false, error: "This action is not available." };
  try {
    const res = await fetch(spec.url, {
      method: spec.method,
      headers: spec.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: spec.body !== undefined ? JSON.stringify(spec.body) : undefined,
    });
    if (res.ok) return { ok: true };
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    return { ok: false, error: json.error ?? `Request failed (${res.status})` };
  } catch {
    return { ok: false, error: "Network error. Check your connection and retry." };
  }
}



