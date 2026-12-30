import { formatUGX } from "./pricing";
import { can, type Resource } from "./permissions";
import type {
  AgentRole,
  Booking,
  Enrollment,
  HostApplication,
  LicenseApplication,
  MechanicBooking,
  Order,
  Payment,
  Payout,
  ProviderAccount,
  SellRequest,
  Submission,
} from "./types";
import {
  bookingStatusLabels,
  enrollmentStatusLabels,
  hostApplicationStatusLabels,
  licenseStageLabels,
  mechanicBookingStatusLabels,
  orderFulfilmentLabels,
  orderStatusLabels,
  paymentStatusLabels,
  payoutStatusLabels,
  providerKindLabels,
  providerStatusLabels,
  sellRequestStatusLabels,
  submissionTypeLabels,
} from "./types";

/**
 * System-wide work board: one card per real operational item (not per ticket —
 * entity tickets are projections, see `tickets.ts`). Pure data layer: the API
 * route loads each store once and calls `buildBoard`; the UI never computes
 * stages or permissions itself.
 */

export type BoardStage = "new" | "working" | "waiting" | "done" | "closed";

export type BoardQueue =
  | "lead"
  | "sell_request"
  | "host"
  | "partner"
  | "rental"
  | "mechanic"
  | "order"
  | "licence"
  | "payout"
  | "enrollment";

export const BOARD_STAGES: BoardStage[] = ["new", "working", "waiting", "done", "closed"];
export const OPEN_STAGES: BoardStage[] = ["new", "working", "waiting", "done"];

export const STAGE_LABELS: Record<BoardStage, string> = {
  new: "Needs review",
  working: "In progress",
  waiting: "Waiting",
  done: "Done",
  closed: "Closed",
};

export type QueueMeta = { label: string; plural: string; resource: Resource };

export const QUEUE_META: Record<BoardQueue, QueueMeta> = {
  lead: { label: "Lead", plural: "Leads", resource: "leads" },
  sell_request: { label: "Sell listing", plural: "Sell requests", resource: "sell_requests" },
  host: { label: "Host car", plural: "Hosts", resource: "hosts" },
  partner: { label: "Partner", plural: "Partners", resource: "partners" },
  rental: { label: "Rental", plural: "Rentals", resource: "bookings" },
  mechanic: { label: "Mechanic job", plural: "Garage", resource: "mechanic_bookings" },
  order: { label: "Order", plural: "Orders", resource: "orders" },
  licence: { label: "License", plural: "Licenses", resource: "licences" },
  payout: { label: "Payout", plural: "Payouts", resource: "payouts" },
  enrollment: { label: "Student", plural: "Students", resource: "students" },
};

export const QUEUE_ORDER: BoardQueue[] = [
  "lead",
  "sell_request",
  "host",
  "partner",
  "rental",
  "mechanic",
  "order",
  "licence",
  "payout",
  "enrollment",
];

export type BoardActionId =
  | "lead_contact"
  | "lead_qualify"
  | "lead_close"
  | "lead_reopen"
  | "lead_assign"
  | "sell_publish"
  | "sell_reject"
  | "sell_unpublish"
  | "sell_close"
  | "host_approve"
  | "host_reject"
  | "partner_approve"
  | "partner_reject"
  | "partner_delete"
  | "partner_subscribe"
  | "partner_unsubscribe"
  | "booking_confirm"
  | "booking_start"
  | "booking_complete"
  | "booking_cancel"
  | "mechanic_confirm"
  | "mechanic_start"
  | "mechanic_complete"
  | "mechanic_cancel"
  | "order_confirm"
  | "order_ready"
  | "order_complete"
  | "order_cancel"
  | "licence_stage"
  | "payout_approve"
  | "payout_paid"
  | "payment_mark_paid"
  | "enrollment_status"
  | "enrollment_step";

export type BoardItem = {
  key: string;
  queue: BoardQueue;
  /** Entity id (or ticket id for lead cards). */
  id: string;
  stage: BoardStage;
  /** Raw state key in the owning store. */
  state: string;
  stateLabel: string;
  title: string;
  subtitle: string;
  who: string;
  phone: string;
  amount?: number;
  moneyLabel?: string;
  /** True when a payment for this card is still pending confirmation. */
  moneyPending: boolean;
  paymentId?: string;
  createdAt: string;
  updatedAt: string;
  ageMs: number;
  waitingReason?: "payment" | "transfer" | "appointment" | "external" | "customer";
  followUpAt?: string;
  followUpDue: boolean;
  assigneeName?: string;
  customerId?: string;
  /** Linked lead ticket (owner / follow-up / call history live there). */
  ticket?: Submission;
  href: string;
  progress?: { current: number; total: number; label: string };
  /** Queue-specific discriminator (sell kind, etc.). */
  variant?: string;
  /** Enrolment: next incomplete lesson step id. */
  nextStepId?: string;
  chips: string[];
  actions: BoardActionId[];
};

export type BoardCounts = {
  byStage: Record<BoardStage, number>;
  byQueue: Record<BoardQueue, number>;
  awaitingPayment: number;
  followUpsDue: number;
  stuck: number;
  doneThisWeek: number;
};

export type BoardPayload = {
  role: AgentRole;
  today: string;
  generatedAt: string;
  agents: { id: string; name: string }[];
  items: BoardItem[];
  counts: BoardCounts;
};

export type BoardSources = {
  role: AgentRole;
  viewerId: string;
  now: string;
  submissions: Submission[];
  licenses: LicenseApplication[];
  sellRequests: SellRequest[];
  hosts: HostApplication[];
  providers: ProviderAccount[];
  bookings: Booking[];
  orders: Order[];
  mechanicBookings: MechanicBooking[];
  payments: Payment[];
  payouts: Payout[];
  enrollments: Enrollment[];
  agents: { id: string; name: string }[];
};

const ENTITY_KEYS = [
  "sellRequestId",
  "hostApplicationId",
  "providerId",
  "orderId",
  "bookingId",
  "mechanicBookingId",
] as const;

const HIDDEN_META = new Set<string>([
  ...ENTITY_KEYS,
  "licenseId",
  "count",
  "source",
  "test",
  "lastNote",
]);

const SUBMISSION_STATUS_LABELS: Record<Submission["status"], string> = {
  new: "New",
  contacted: "Contacted",
  qualified: "Qualified",
  closed: "Closed",
};

const LICENCE_FLOW: LicenseApplication["stage"][] = [
  "submitted",
  "documents_review",
  "uneb_registered",
  "theory_passed",
  "practical_scheduled",
  "practical_passed",
  "ura_submitted",
  "license_issued",
];

const LICENCE_TYPE_LABELS: Record<LicenseApplication["licenseType"], string> = {
  learner: "Learner",
  provisional: "Provisional",
  full: "Full",
  renewal: "Renewal",
};

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** A submission with no backing entity: it is its own work item. */
export function isLeadTicket(s: Submission): boolean {
  const m = s.metadata ?? {};
  return !ENTITY_KEYS.some((k) => Boolean(m[k]));
}

function metaSummary(s: Submission): string {
  const meta = s.metadata ?? {};
  return Object.entries(meta)
    .filter(([k, v]) => !HIDDEN_META.has(k) && String(v).trim())
    .slice(0, 2)
    .map(([, v]) => String(v))
    .join(" · ");
}

type BaseItem = Omit<
  BoardItem,
  "ageMs" | "followUpDue" | "followUpAt" | "assigneeName" | "ticket"
>;

export function buildBoard(src: BoardSources): BoardPayload {
  const { role, viewerId, now, agents } = src;
  const nowMs = Date.parse(now) || Date.now();
  const today = new Date(nowMs).toISOString().slice(0, 10);
  const agentName = new Map(agents.map((a) => [a.id, a.name]));
  const canViewLeads = can(role, "leads", "view");
  const canAssignLeads = can(role, "leads", "assign");
  const canEdit = (queue: BoardQueue) => can(role, QUEUE_META[queue].resource, "edit");
  const canDeletePartner = can(role, "partners", "delete");
  const canConfirmPayment = can(role, "payments", "edit");

  // Linked tickets: newest first, so the first match for an entity is current.
  const ticketIndex = new Map<string, Submission[]>();
  for (const s of [...src.submissions].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    const m = s.metadata ?? {};
    for (const k of ENTITY_KEYS) {
      const id = m[k];
      if (!id) continue;
      const key = `${k}:${id}`;
      const list = ticketIndex.get(key);
      if (list) list.push(s);
      else ticketIndex.set(key, [s]);
    }
  }
  const linkedTicket = (key: string, type?: Submission["type"]) => {
    const list = ticketIndex.get(key) ?? [];
    return type ? list.find((t) => t.type === type) : list[0];
  };

  // Payments by entity. `pendingPayment` is the confirmation work item.
  const latestPayment = new Map<string, Payment>();
  const pendingPayment = new Map<string, Payment>();
  for (const p of [...src.payments].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const key = `${p.entityType}:${p.entityId}`;
    latestPayment.set(key, p);
    if (p.status === "pending") pendingPayment.set(key, p);
  }

  const items: BoardItem[] = [];

  const finish = (base: BaseItem, ticket?: Submission): BoardItem => ({
    ...base,
    ageMs: Math.max(0, nowMs - Date.parse(base.createdAt)),
    followUpAt: ticket?.followUpAt,
    followUpDue: Boolean(ticket?.followUpAt && ticket.followUpAt <= today),
    assigneeName: ticket?.assignedAgentId ? agentName.get(ticket.assignedAgentId) : undefined,
    ticket: canViewLeads ? ticket : undefined,
  });

  // ── Leads: submissions with no backing entity ────────────────────────────
  const leads = src.submissions
    .filter(isLeadTicket)
    .filter((s) => role !== "sales_agent" || !s.assignedAgentId || s.assignedAgentId === viewerId);

  for (const s of leads) {
    const stage: BoardStage =
      s.status === "new"
        ? "new"
        : s.status === "contacted"
          ? "working"
          : s.status === "qualified"
            ? "done"
            : "closed";
    const actions: BoardActionId[] = [];
    if (canEdit("lead")) {
      if (stage === "new") actions.push("lead_contact", "lead_qualify");
      if (stage === "working") actions.push("lead_qualify");
      if (stage !== "closed") actions.push("lead_close");
      if (stage !== "new") actions.push("lead_reopen");
    }
    if (canAssignLeads) actions.push("lead_assign");
    const chips: string[] = [];
    if ((s.callCount ?? 0) > 0) chips.push(`${s.callCount} call${s.callCount === 1 ? "" : "s"}`);
    items.push(
      finish(
        {
          key: `lead:${s.id}`,
          queue: "lead",
          id: s.id,
          stage,
          state: s.status,
          stateLabel: SUBMISSION_STATUS_LABELS[s.status],
          title: submissionTypeLabels[s.type],
          subtitle: (s.message ?? "").trim().slice(0, 90) || metaSummary(s) || "Website enquiry",
          who: s.name,
          phone: s.phone,
          moneyPending: false,
          createdAt: s.createdAt,
          updatedAt: s.createdAt,
          customerId: s.customerId,
          href: `/dashboard/leads?open=${encodeURIComponent(s.id)}`,
          chips,
          actions,
        },
        s,
      ),
    );
  }

  // ── Sell listings ────────────────────────────────────────────────────────
  for (const r of src.sellRequests) {
    const stage: BoardStage =
      r.status === "pending" ? "new" : r.status === "published" ? "done" : "closed";
    const actions: BoardActionId[] = [];
    if (canEdit("sell_request")) {
      if (r.status === "pending") {
        actions.push("sell_publish", "sell_reject");
        if (r.kind === "swap") actions.push("sell_close");
      }
      if (r.status === "published") actions.push("sell_unpublish");
    }
    const kindLabel = r.kind === "car" ? "Car" : r.kind === "equipment" ? "Equipment" : "Swap";
    const chips: string[] = [];
    if (r.kind === "swap" && r.swapFor) chips.push(`Wants ${r.swapFor}`);
    if (r.providerId) chips.push("Reseller");
    items.push(
      finish(
        {
          key: `sell_request:${r.id}`,
          queue: "sell_request",
          id: r.id,
          stage,
          state: r.status,
          stateLabel: sellRequestStatusLabels[r.status],
          title: r.name,
          subtitle: [kindLabel, r.year ? String(r.year) : "", r.category].filter(Boolean).join(" · "),
          who: r.sellerName,
          phone: r.phone,
          amount: r.priceValue,
          moneyLabel: r.price,
          moneyPending: false,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt ?? r.createdAt,
          customerId: r.customerId,
          href: "/dashboard/sell-requests",
          variant: r.kind,
          chips,
          actions,
        },
        linkedTicket(`sellRequestId:${r.id}`),
      ),
    );
  }

  // ── Host applications ────────────────────────────────────────────────────
  for (const a of src.hosts) {
    const stage: BoardStage =
      a.status === "pending" ? "new" : a.status === "approved" ? "done" : "closed";
    const actions: BoardActionId[] = [];
    if (canEdit("host") && a.status === "pending") actions.push("host_approve", "host_reject");
    items.push(
      finish(
        {
          key: `host:${a.id}`,
          queue: "host",
          id: a.id,
          stage,
          state: a.status,
          stateLabel: hostApplicationStatusLabels[a.status],
          title: a.carName,
          subtitle: [a.carYear ? String(a.carYear) : "", a.carCategory, `${a.planId} plan`]
            .filter(Boolean)
            .join(" · "),
          who: a.ownerName,
          phone: a.phone,
          moneyLabel: `${formatUGX(a.expectedDailyRate)}/day`,
          chips: a.hasInsurance === false ? ["No insurance"] : [],
          moneyPending: false,
          createdAt: a.createdAt,
          updatedAt: a.updatedAt ?? a.createdAt,
          customerId: a.customerId,
          href: "/dashboard/hosts",
          actions,
        },
        linkedTicket(`hostApplicationId:${a.id}`),
      ),
    );
  }

  // ── Partners (providers) ─────────────────────────────────────────────────
  for (const p of src.providers) {
    const stage: BoardStage =
      p.status === "pending" ? "new" : p.status === "approved" ? "done" : "closed";
    const actions: BoardActionId[] = [];
    if (canEdit("partner")) {
      if (p.status === "pending") actions.push("partner_approve", "partner_reject");
      if (p.status === "approved" && p.kind === "mechanic") {
        actions.push(p.subscription?.status === "active" ? "partner_unsubscribe" : "partner_subscribe");
      }
      if (canDeletePartner) actions.push("partner_delete");
    }
    items.push(
      finish(
        {
          key: `partner:${p.id}`,
          queue: "partner",
          id: p.id,
          stage,
          state: p.status,
          stateLabel: providerStatusLabels[p.status],
          title: p.businessName,
          subtitle: `${providerKindLabels[p.kind] ?? p.kind} · ${p.location}`,
          who: p.contactName,
          phone: p.phone,
          moneyPending: false,
          createdAt: p.createdAt,
          updatedAt: p.updatedAt ?? p.createdAt,
          customerId: p.customerId,
          href: "/dashboard/providers",
          chips: p.subscription?.status === "active" ? ["Direct subscription"] : [],
          actions,
        },
        linkedTicket(`providerId:${p.id}`, "provider_application"),
      ),
    );
  }

  const paymentInfo = (
    entityType: "order" | "booking",
    id: string,
    recorded?: Payment["status"],
  ) => {
    const key = `${entityType}:${id}`;
    const pending = pendingPayment.get(key);
    const latest = latestPayment.get(key);
    const status = recorded ?? latest?.status;
    return {
      isPending: recorded === "pending" || Boolean(pending),
      label: status ? paymentStatusLabels[status] : undefined,
      paymentId: pending?.id,
    };
  };

  // ── Rental bookings ──────────────────────────────────────────────────────
  for (const b of src.bookings) {
    const pay = paymentInfo("booking", b.id, b.paymentStatus);
    let stage: BoardStage;
    let waitingReason: BoardItem["waitingReason"];
    if (b.status === "cancelled") stage = "closed";
    else if (b.status === "completed") stage = "done";
    else if (b.status === "active") stage = "working";
    else if (b.status === "confirmed") {
      if (pay.isPending) {
        stage = "waiting";
        waitingReason = "payment";
      } else {
        stage = "working";
      }
    } else stage = "new";

    const actions: BoardActionId[] = [];
    if (canEdit("rental")) {
      if (b.status === "pending") actions.push("booking_confirm", "booking_cancel");
      if (b.status === "confirmed") actions.push("booking_start", "booking_complete", "booking_cancel");
      if (b.status === "active") actions.push("booking_complete", "booking_cancel");
    }
    if (pay.isPending && pay.paymentId && canConfirmPayment) actions.push("payment_mark_paid");

    items.push(
      finish(
        {
          key: `rental:${b.id}`,
          queue: "rental",
          id: b.id,
          stage,
          state: b.status,
          stateLabel: bookingStatusLabels[b.status],
          title: b.itemName,
          subtitle: `${b.days} day${b.days === 1 ? "" : "s"} · ${b.startDate} → ${b.endDate}`,
          who: b.customerName,
          phone: b.phone,
          amount: b.total,
          moneyLabel: pay.label,
          moneyPending: pay.isPending,
          paymentId: pay.paymentId,
          waitingReason,
          createdAt: b.createdAt,
          updatedAt: b.updatedAt ?? b.createdAt,
          customerId: b.customerId,
          href: "/dashboard/bookings",
          chips: pay.label ? [pay.label] : [],
          actions,
        },
        linkedTicket(`bookingId:${b.id}`),
      ),
    );
  }

  // ── Mechanic bookings ────────────────────────────────────────────────────
  for (const m of src.mechanicBookings) {
    const stage: BoardStage =
      m.status === "cancelled"
        ? "closed"
        : m.status === "completed"
          ? "done"
          : m.status === "pending"
            ? "new"
            : "working";
    const actions: BoardActionId[] = [];
    if (canEdit("mechanic")) {
      if (m.status === "pending") actions.push("mechanic_confirm", "mechanic_cancel");
      if (m.status === "confirmed") {
        actions.push("mechanic_start", "mechanic_complete", "mechanic_cancel");
      }
      if (m.status === "in_progress") actions.push("mechanic_complete", "mechanic_cancel");
    }
    const chips: string[] = [];
    if (m.quotedPrice) chips.push(`${formatUGX(m.quotedPrice)} quote`);
    chips.push(m.serviceLocation === "pickup" ? "Pickup" : "Drop-off");
    items.push(
      finish(
        {
          key: `mechanic:${m.id}`,
          queue: "mechanic",
          id: m.id,
          stage,
          state: m.status,
          stateLabel: mechanicBookingStatusLabels[m.status],
          title: m.vehicle,
          subtitle: `${m.serviceType} · ${m.preferredDate} ${m.preferredTime}`,
          who: m.customerName,
          phone: m.phone,
          amount: m.quotedPrice,
          moneyPending: false,
          createdAt: m.createdAt,
          updatedAt: m.updatedAt ?? m.createdAt,
          customerId: m.customerId,
          href: "/dashboard/mechanics",
          chips,
          actions,
        },
        linkedTicket(`mechanicBookingId:${m.id}`),
      ),
    );
  }

  // ── Shop orders ──────────────────────────────────────────────────────────
  for (const o of src.orders) {
    const pay = paymentInfo("order", o.id, o.paymentStatus);
    let stage: BoardStage;
    let waitingReason: BoardItem["waitingReason"];
    if (o.status === "cancelled") stage = "closed";
    else if (o.status === "completed") stage = "done";
    else if (o.status === "requested") stage = "new";
    else if (pay.isPending) {
      stage = "waiting";
      waitingReason = "payment";
    } else stage = "working";

    const actions: BoardActionId[] = [];
    if (canEdit("order")) {
      if (o.status === "requested") actions.push("order_confirm", "order_cancel");
      if (o.status === "confirmed") actions.push("order_ready", "order_complete", "order_cancel");
      if (o.status === "ready") actions.push("order_complete", "order_cancel");
    }
    if (pay.isPending && pay.paymentId && canConfirmPayment) actions.push("payment_mark_paid");

    const first = o.items[0]?.name ?? `Order ${o.id.slice(0, 6)}`;
    const title = o.items.length > 1 ? `${first} +${o.items.length - 1}` : first;
    const chips: string[] = [];
    if (pay.label) chips.push(pay.label);
    chips.push(orderFulfilmentLabels[o.fulfilment] ?? o.fulfilment);
    items.push(
      finish(
        {
          key: `order:${o.id}`,
          queue: "order",
          id: o.id,
          stage,
          state: o.status,
          stateLabel: orderStatusLabels[o.status],
          title,
          subtitle: `${o.items.length} item${o.items.length === 1 ? "" : "s"} · ${formatUGX(o.total)}`,
          who: o.customerName,
          phone: o.phone,
          amount: o.total,
          moneyLabel: pay.label,
          moneyPending: pay.isPending,
          paymentId: pay.paymentId,
          waitingReason,
          createdAt: o.createdAt,
          updatedAt: o.updatedAt ?? o.createdAt,
          customerId: o.customerId,
          href: "/dashboard/orders",
          chips,
          actions,
        },
        linkedTicket(`orderId:${o.id}`),
      ),
    );
  }

  // ── License applications ─────────────────────────────────────────────────
  for (const l of src.licenses) {
    const flowIndex = LICENCE_FLOW.indexOf(l.stage);
    let stage: BoardStage;
    let waitingReason: BoardItem["waitingReason"];
    if (l.stage === "rejected") stage = "closed";
    else if (l.stage === "license_issued") stage = "done";
    else if (l.stage === "submitted") stage = "new";
    else if (l.stage === "practical_scheduled") {
      stage = "waiting";
      waitingReason = "appointment";
    } else if (l.stage === "ura_submitted") {
      stage = "waiting";
      waitingReason = "external";
    } else stage = "working";

    const actions: BoardActionId[] = [];
    if (canEdit("licence") && stage !== "done" && stage !== "closed") actions.push("licence_stage");

    const docs = Object.values(l.documents ?? {}).filter(Boolean).length;
    const total = Math.max(1, Object.keys(l.documents ?? {}).length);
    items.push(
      finish(
        {
          key: `licence:${l.id}`,
          queue: "licence",
          id: l.id,
          stage,
          state: l.stage,
          stateLabel: licenseStageLabels[l.stage],
          title: `${LICENCE_TYPE_LABELS[l.licenseType]} licence`,
          subtitle:
            flowIndex >= 0
              ? `Stage ${flowIndex + 1} of ${LICENCE_FLOW.length} · ${licenseStageLabels[l.stage]}`
              : licenseStageLabels[l.stage],
          who: l.name,
          phone: l.phone,
          moneyPending: false,
          waitingReason,
          createdAt: l.createdAt,
          updatedAt: l.updatedAt ?? l.createdAt,
          customerId: l.customerId,
          href: "/dashboard/licenses",
          progress:
            flowIndex >= 0
              ? {
                  current: flowIndex + 1,
                  total: LICENCE_FLOW.length,
                  label: licenseStageLabels[l.stage],
                }
              : undefined,
          chips: [`${docs}/${total} documents`],
          actions,
        },
        undefined,
      ),
    );
  }

  // ── Vendor payouts ───────────────────────────────────────────────────────
  const providerById = new Map(src.providers.map((p) => [p.id, p]));
  for (const p of src.payouts) {
    const provider = providerById.get(p.providerId);
    const stage: BoardStage =
      p.status === "pending" ? "new" : p.status === "approved" ? "waiting" : "done";
    const actions: BoardActionId[] = [];
    if (canEdit("payout")) {
      if (p.status === "pending") actions.push("payout_approve");
      if (p.status === "approved") actions.push("payout_paid");
    }
    items.push(
      finish({
        key: `payout:${p.id}`,
        queue: "payout",
        id: p.id,
        stage,
        state: p.status,
        stateLabel: payoutStatusLabels[p.status],
        title: p.providerName,
        subtitle: `${p.orderRef} · ${p.description}`,
        who: provider?.contactName ?? p.providerName,
        phone: provider?.phone ?? "",
        amount: p.net,
        moneyLabel: payoutStatusLabels[p.status],
        moneyPending: false,
        waitingReason: stage === "waiting" ? "transfer" : undefined,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt ?? p.createdAt,
        href: "/dashboard/payouts",
        chips: [`Due ${p.dueDate}`],
        actions,
      }),
    );
  }

  // ── Student enrolments ───────────────────────────────────────────────────
  for (const e of src.enrollments) {
    const stage: BoardStage =
      e.status === "cancelled"
        ? "closed"
        : e.status === "completed"
          ? "done"
          : e.status === "paused"
            ? "waiting"
            : "working";
    const doneSteps = e.steps.filter((s) => s.status === "completed").length;
    const nextStep = e.steps.find((s) => s.status !== "completed");
    const actions: BoardActionId[] = [];
    if (canEdit("enrollment") && stage !== "done" && stage !== "closed") {
      if (nextStep) actions.push("enrollment_step");
      actions.push("enrollment_status");
    }
    items.push(
      finish({
        key: `enrollment:${e.id}`,
        queue: "enrollment",
        id: e.id,
        stage,
        state: e.status,
        stateLabel: enrollmentStatusLabels[e.status],
        title: e.courseName,
        subtitle: `${doneSteps}/${e.steps.length} steps done`,
        who: e.name,
        phone: e.phone,
        moneyPending: false,
        waitingReason: stage === "waiting" ? "customer" : undefined,
        createdAt: e.startedAt,
        updatedAt: e.updatedAt ?? e.startedAt,
        customerId: e.customerId,
        href: "/dashboard/students",
        progress: { current: doneSteps, total: Math.max(1, e.steps.length), label: enrollmentStatusLabels[e.status] },
        nextStepId: nextStep?.stepId,
        chips: [],
        actions,
      }),
    );
  }

  // ── Trim history, then count what the board actually shows ───────────────
  const closedCutoff = nowMs - 14 * DAY;
  const doneCutoff = nowMs - 30 * DAY;
  const byGroup = new Map<string, BoardItem[]>();
  for (const it of items) {
    const key = `${it.queue}:${it.stage}`;
    const list = byGroup.get(key);
    if (list) list.push(it);
    else byGroup.set(key, [it]);
  }
  const openAsc = (a: BoardItem, b: BoardItem) => a.createdAt.localeCompare(b.createdAt);
  const recentDesc = (a: BoardItem, b: BoardItem) => b.updatedAt.localeCompare(a.updatedAt);
  const kept: BoardItem[] = [];
  for (const [key, list] of byGroup) {
    const stage = key.split(":")[1] as BoardStage;
    if (stage === "closed") {
      kept.push(
        ...list
          .filter((i) => Date.parse(i.updatedAt) >= closedCutoff)
          .sort(recentDesc)
          .slice(0, 30),
      );
    } else if (stage === "done") {
      kept.push(
        ...list
          .filter((i) => Date.parse(i.updatedAt) >= doneCutoff)
          .sort(recentDesc)
          .slice(0, 40),
      );
    } else {
      kept.push(...list.sort(openAsc).slice(0, 60));
    }
  }

  const counts: BoardCounts = {
    byStage: { new: 0, working: 0, waiting: 0, done: 0, closed: 0 },
    byQueue: {
      lead: 0,
      sell_request: 0,
      host: 0,
      partner: 0,
      rental: 0,
      mechanic: 0,
      order: 0,
      licence: 0,
      payout: 0,
      enrollment: 0,
    },
    awaitingPayment: 0,
    followUpsDue: 0,
    stuck: 0,
    doneThisWeek: 0,
  };
  for (const it of kept) {
    counts.byStage[it.stage] += 1;
    counts.byQueue[it.queue] += 1;
    if (it.moneyPending) counts.awaitingPayment += 1;
    if (it.followUpDue) counts.followUpsDue += 1;
    if (it.stage !== "closed" && it.stage !== "done" && it.ageMs > 72 * HOUR) counts.stuck += 1;
    if (it.stage === "done" && nowMs - Date.parse(it.updatedAt) < 7 * DAY) counts.doneThisWeek += 1;
  }

  return {
    role,
    today,
    generatedAt: now,
    agents: src.agents,
    items: kept,
    counts,
  };
}
