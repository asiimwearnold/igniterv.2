import { NextResponse } from "next/server";
import { requireAgent } from "@/lib/auth";
import { getBookings } from "@/lib/bookings-store";
import { getHostApplications } from "@/lib/host-store";
import { getMechanicBookings } from "@/lib/mechanics-store";
import { getProviders } from "@/lib/providers-store";
import { getSellRequests } from "@/lib/sell-store";
import { getLicenseApplications, getSubmissions } from "@/lib/store";
import { providerKindLabels, submissionTypeLabels } from "@/lib/types";
import { buildWorkload } from "@/lib/workload-server";

type NeedsActionKind =
  | "lead"
  | "sell_request"
  | "host"
  | "provider"
  | "mechanic_booking"
  | "booking"
  | "license";

export async function GET() {
  try {
    const agent = await requireAgent();
    const isOps = agent.role === "admin" || agent.role === "ops_agent";
    const isSales = agent.role === "admin" || agent.role === "sales_agent";

    const [submissions, licenses, sellRequests, hostApps, providers, mechanicBookings, bookings] =
      await Promise.all([
        getSubmissions(),
        getLicenseApplications(),
        isOps ? getSellRequests() : Promise.resolve([]),
        isOps ? getHostApplications() : Promise.resolve([]),
        isOps ? getProviders() : Promise.resolve([]),
        isOps ? getMechanicBookings() : Promise.resolve([]),
        isOps ? getBookings() : Promise.resolve([]),
      ]);

    const visibleSubmissions = isSales
      ? submissions.filter(
          (s) => !s.assignedAgentId || s.assignedAgentId === agent.id,
        )
      : submissions;
    const newLeads = visibleSubmissions.filter((s) => s.status === "new");

    const pendingSell = sellRequests.filter((r) => r.status === "pending");
    const pendingHosts = hostApps.filter((a) => a.status === "pending");
    const pendingProviders = providers.filter((p) => p.status === "pending");
    const toConfirmMechanic = mechanicBookings.filter(
      (b) => b.status === "pending" || b.status === "confirmed",
    );
    const toConfirmRental = bookings.filter((b) => b.status === "pending");
    const licensesInProgress = licenses.filter(
      (l) => l.stage !== "license_issued" && l.stage !== "rejected",
    );

    const needsAction: {
      id: string;
      kind: NeedsActionKind;
      who: string;
      what: string;
      age: string;
      href: string;
    }[] = [
      ...newLeads.map((s) => ({
        id: `lead-${s.id}`,
        kind: "lead" as const,
        who: s.name,
        what: submissionTypeLabels[s.type],
        age: s.createdAt,
        href: "/dashboard/leads",
      })),
      ...pendingSell.map((r) => ({
        id: `sell-${r.id}`,
        kind: "sell_request" as const,
        who: r.sellerName,
        what: `Sell listing · ${r.name}`,
        age: r.createdAt,
        href: "/dashboard/sell-requests",
      })),
      ...pendingHosts.map((a) => ({
        id: `host-${a.id}`,
        kind: "host" as const,
        who: a.ownerName,
        what: `Host · ${a.carName}`,
        age: a.createdAt,
        href: "/dashboard/hosts",
      })),
      ...pendingProviders.map((p) => ({
        id: `provider-${p.id}`,
        kind: "provider" as const,
        who: p.businessName,
        what: `Partner · ${providerKindLabels[p.kind] ?? p.kind}`,
        age: p.createdAt,
        href: "/dashboard/providers",
      })),
      ...toConfirmMechanic.map((b) => ({
        id: `mbook-${b.id}`,
        kind: "mechanic_booking" as const,
        who: b.customerName,
        what: `Mechanic booking · ${b.vehicle}`,
        age: b.createdAt,
        href: "/dashboard/mechanics",
      })),
      ...toConfirmRental.map((b) => ({
        id: `book-${b.id}`,
        kind: "booking" as const,
        who: b.customerName,
        what: `Rental · ${b.itemName}`,
        age: b.createdAt,
        href: "/dashboard/bookings",
      })),
      ...licensesInProgress.map((l) => ({
        id: `lic-${l.id}`,
        kind: "license" as const,
        who: l.name,
        what: `Licence · ${l.licenseType}`,
        age: l.createdAt,
        href: "/dashboard/licenses",
      })),
    ].sort((a, b) => new Date(b.age).getTime() - new Date(a.age).getTime());

    const counters = {
      awaitingContact: newLeads.length,
      pendingReviews: pendingSell.length + pendingHosts.length + pendingProviders.length,
      bookingsToConfirm: toConfirmMechanic.length + toConfirmRental.length,
      licensesInProgress: licensesInProgress.length,
    };

    // The header gauge: needle from `counters`, arrow from today's in/out flow.
    const workload = await buildWorkload({
      role: agent.role,
      counters,
      arrivedSources: [
        ...visibleSubmissions,
        ...sellRequests,
        ...hostApps,
        ...providers,
        ...mechanicBookings,
        ...bookings,
        ...licenses,
      ],
    });

    return NextResponse.json({
      counters,
      workload,
      needsAction,
      recent: visibleSubmissions.slice(0, 8).map((s) => ({
        id: s.id,
        name: s.name,
        type: submissionTypeLabels[s.type],
        status: s.status,
        age: s.createdAt,
      })),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "Unauthorized" ? 401 : 500 });
  }
}
