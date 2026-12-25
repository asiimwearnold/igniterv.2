import { NextResponse } from "next/server";
import { getSubmissions, updateSubmissionStatus } from "@/lib/store";
import { requirePermission } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { statusUpdateSchema } from "@/lib/validation";
import { resolveAccountContext } from "@/lib/account-context";
import { getSellRequestById } from "@/lib/sell-store";
import { getHostApplicationById } from "@/lib/host-store";
import { getOrderById } from "@/lib/orders-store";
import { getBookingById } from "@/lib/bookings-store";
import { getMechanicBookingById } from "@/lib/mechanics-store";
import {
  bookingStatusLabels,
  hostApplicationStatusLabels,
  mechanicBookingStatusLabels,
  orderStatusLabels,
  sellRequestStatusLabels,
  type Submission,
} from "@/lib/types";

/** The owning entity's human status, shown alongside the ticket pipeline. */
async function requestStatusFor(s: Submission): Promise<string | undefined> {
  const m = s.metadata ?? {};
  if (m.sellRequestId) {
    const r = await getSellRequestById(m.sellRequestId);
    return r ? sellRequestStatusLabels[r.status] : undefined;
  }
  if (m.hostApplicationId) {
    const r = await getHostApplicationById(m.hostApplicationId);
    return r ? hostApplicationStatusLabels[r.status] : undefined;
  }
  if (m.orderId) {
    const r = await getOrderById(m.orderId);
    return r ? orderStatusLabels[r.status] : undefined;
  }
  if (m.bookingId) {
    const r = await getBookingById(m.bookingId);
    return r ? bookingStatusLabels[r.status] : undefined;
  }
  if (m.mechanicBookingId) {
    const r = await getMechanicBookingById(m.mechanicBookingId);
    return r ? mechanicBookingStatusLabels[r.status] : undefined;
  }
  return undefined;
}

export async function GET(request: Request) {
  try {
    const agent = await requirePermission("leads", "view");
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");
    const role = searchParams.get("role");
    const status = searchParams.get("status");

    let submissions = await getSubmissions();

    // sales_agents only see submissions assigned to them or unassigned
    if (agent.role !== "admin") {
      submissions = submissions.filter(
        (s) => !s.assignedAgentId || s.assignedAgentId === agent.id,
      );
    }

    if (type) submissions = submissions.filter((s) => s.type === type);
    if (role) submissions = submissions.filter((s) => s.role === role);
    if (status) submissions = submissions.filter((s) => s.status === status);

    const enriched = await Promise.all(
      submissions.map(async (s) => ({
        ...s,
        account: await resolveAccountContext(s).catch(() => undefined),
        requestStatus: await requestStatusFor(s).catch(() => undefined),
      })),
    );

    return NextResponse.json(enriched);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const agent = await requirePermission("leads", "edit");
    const body = await request.json();
    const parsed = statusUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    // sales_agents can only update submissions assigned to them or unassigned
    if (agent.role !== "admin") {
      const all = await getSubmissions();
      const target = all.find((s) => s.id === parsed.data.id);
      if (target && target.assignedAgentId && target.assignedAgentId !== agent.id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const updated = await updateSubmissionStatus(
      parsed.data.id,
      parsed.data.status,
      { id: agent.id, name: agent.name },
    );

    if (!updated) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    await logAudit(agent, `ticket.${updated.status}`, "submission", updated.id, {
      type: updated.type,
    });
    return NextResponse.json(updated);
  } catch (e) {
    return apiError(e);
  }
}
