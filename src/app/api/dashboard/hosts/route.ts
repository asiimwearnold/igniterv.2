import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { syncTicket } from "@/lib/tickets";
import { publishStatusChange } from "@/lib/comms/status-events";
import { upsertCar } from "@/lib/cars-store";
import {
  deleteHostApplication,
  getHostApplicationById,
  getHostApplications,
  updateHostApplicationStatus,
} from "@/lib/host-store";
import {
  buildInspection,
  evaluateInspection,
  inspectionGateError,
  inspectionGradeLabels,
} from "@/lib/inspection-standard";
import { revalidateListingCaches } from "@/lib/revalidate";
import { getPlan } from "@/data/rental-plans";
import { formatUGX } from "@/lib/pricing";
import { hostApplicationActionSchema } from "@/lib/validation";

const CAR_LABELS: Record<string, string> = {
  suv: "SUV",
  sedan: "Sedan",
  truck: "Truck",
  bike: "Bike",
};

const DEFAULT_HOST_IMAGE = "/uploads/seed/1502877338535-766e1452684a.jpg";

export async function GET() {
  try {
    await requirePermission("hosts", "view");
    return NextResponse.json(await getHostApplications());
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
    const agent = await requirePermission("hosts", "edit");
    const body = await request.json();
    const parsed = hostApplicationActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const app = await getHostApplicationById(parsed.data.id);
    if (!app) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    if (parsed.data.action === "reject") {
      const updated = await updateHostApplicationStatus(
        app.id,
        "rejected",
        undefined,
        undefined,
        parsed.data.note,
      );
      await syncTicket("hostApplicationId", app.id, "closed", parsed.data.note ?? "Rejected");
      await logAudit(
        agent,
        "host.reject",
        "host_application",
        app.id,
        parsed.data.note ? { note: parsed.data.note } : undefined,
      );
      await publishStatusChange({
        entityType: "host",
        entityId: app.id,
        from: app.status,
        to: "rejected",
        actorId: agent.id,
        meta: parsed.data.note ? { note: parsed.data.note } : undefined,
      });
      return NextResponse.json({ application: updated });
    }

    if (app.status === "approved" && app.publishedListingId) {
      return NextResponse.json({ error: "Already approved" }, { status: 400 });
    }

    // Inspection gate: a host car cannot be listed for rent until it passes the standard.
    if (!parsed.data.inspection) {
      return NextResponse.json(
        {
          error:
            "Inspection is required before this host car can be published: record the checklist results in the approval form.",
        },
        { status: 400 },
      );
    }
    const inspection = buildInspection(parsed.data.inspection);
    const evaluation = evaluateInspection(inspection);
    if (!evaluation.ok) {
      return NextResponse.json(
        { error: inspectionGateError(evaluation), evaluation },
        { status: 400 },
      );
    }

    const plan = getPlan(app.planId);
    const publishedListingId = `host-${app.id.slice(0, 6)}`;
    const categoryLabel = CAR_LABELS[app.carCategory] ?? app.carCategory;
    const monthlyEquivalent = app.expectedDailyRate * 30;

    await upsertCar({
      id: publishedListingId,
      name: app.carName,
      subtitle: `${app.carYear ? `${app.carYear} · ` : ""}${categoryLabel} · Host rental`,
      price: formatUGX(monthlyEquivalent),
      priceValue: monthlyEquivalent,
      specs: [
        app.carYear ? String(app.carYear) : "",
        categoryLabel,
        "Host rental",
        "Rent only",
      ].filter(Boolean),
      condition: app.carCondition,
      category: app.carCategory,
      imageUrl: DEFAULT_HOST_IMAGE,
      description:
        `Rented out by ${app.ownerName} through the Ignite RV Host Programme` +
        (plan
          ? ` on the ${plan.name} plan (${plan.commissionPct}% platform fee, ${
              plan.monthlyFee === 0 ? "no monthly fee" : `${formatUGX(plan.monthlyFee)}/month`
            }).`
          : ".") +
        (app.notes ? ` Owner notes: ${app.notes}` : ""),
      highlights: [
        `Hosted by ${app.ownerName}`,
        plan ? `${plan.name} plan host` : "Verified host",
        `Rent from ${formatUGX(app.expectedDailyRate)}/day`,
        `Inspected ${inspection.score}/100: ${inspectionGradeLabels[evaluation.grade]}`,
      ],
      listingMode: "rent",
      dailyRate: app.expectedDailyRate,
      weeklyRate: Math.round(app.expectedDailyRate * 6),
      rentalDeposit: Math.round(app.expectedDailyRate * 2),
      inspection,
      available: true,
      featured: false,
    });

    revalidateListingCaches();
    const updated = await updateHostApplicationStatus(
      app.id,
      "approved",
      publishedListingId,
      inspection,
    );
    await syncTicket("hostApplicationId", app.id, "qualified", "Approved and published");
    await logAudit(agent, "host.approve", "host_application", app.id, {
      publishedListingId,
      score: String(inspection.score),
    });
    await publishStatusChange({
      entityType: "host",
      entityId: app.id,
      from: app.status,
      to: "approved",
      actorId: agent.id,
    });
    return NextResponse.json({
      application: updated,
      publishedListingId,
      evaluation,
    });
  } catch (e) {
    return apiError(e);
  }
}

export async function DELETE(request: Request) {
  try {
    const agent = await requirePermission("hosts", "delete");
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
    const ok = await deleteHostApplication(id);
    if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
    await logAudit(agent, "host.delete", "host_application", id);
    return NextResponse.json({ success: true });
  } catch (e) {
    return apiError(e);
  }
}
