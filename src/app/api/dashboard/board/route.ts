import { NextResponse } from "next/server";
import { requireAgent } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { can } from "@/lib/permissions";
import { buildBoard } from "@/lib/board";
import { getAgents } from "@/lib/agents";
import { getBookings } from "@/lib/bookings-store";
import { getEnrollments } from "@/lib/enrollments-store";
import { getHostApplications } from "@/lib/host-store";
import { getMechanicBookings } from "@/lib/mechanics-store";
import { getOrders } from "@/lib/orders-store";
import { listPayments } from "@/lib/payments-store";
import { listPayouts } from "@/lib/payouts-store";
import { getProviders } from "@/lib/providers-store";
import { getSellRequests } from "@/lib/sell-store";
import { getLicenseApplications, getSubmissions } from "@/lib/store";

/**
 * GET: the whole system as one board payload. Each store is read exactly once
 * (no per-row store lookups — that is what made /submissions take ~27s), and
 * every queue is gated by the caller's capability so the board can never show
 * a queue the role cannot open.
 */
export async function GET() {
  try {
    const agent = await requireAgent();
    const role = agent.role;
    const view = (resource: Parameters<typeof can>[1]) => can(role, resource, "view");

    const [
      submissions,
      licenses,
      sellRequests,
      hosts,
      providers,
      bookings,
      orders,
      mechanicBookings,
      payments,
      payouts,
      enrollments,
      agents,
    ] = await Promise.all([
      view("leads") ? getSubmissions() : Promise.resolve([]),
      getLicenseApplications(),
      view("sell_requests") ? getSellRequests() : Promise.resolve([]),
      view("hosts") ? getHostApplications() : Promise.resolve([]),
      view("partners") ? getProviders() : Promise.resolve([]),
      view("bookings") ? getBookings() : Promise.resolve([]),
      view("orders") ? getOrders() : Promise.resolve([]),
      view("mechanic_bookings") ? getMechanicBookings() : Promise.resolve([]),
      view("payments") ? listPayments() : Promise.resolve([]),
      view("payouts") ? listPayouts() : Promise.resolve([]),
      view("students") ? getEnrollments() : Promise.resolve([]),
      view("leads") || view("partners") || view("payouts")
        ? getAgents()
        : Promise.resolve([]),
    ]);

    const payload = buildBoard({
      role,
      viewerId: agent.id,
      now: new Date().toISOString(),
      submissions,
      licenses,
      sellRequests,
      hosts,
      providers,
      bookings,
      orders,
      mechanicBookings,
      payments,
      payouts,
      enrollments,
      agents: agents.map((a) => ({ id: a.id, name: a.name })),
    });

    return NextResponse.json(payload);
  } catch (e) {
    return apiError(e);
  }
}
