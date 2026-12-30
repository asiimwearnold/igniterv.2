import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import {
  buildInspection,
  evaluateInspection,
  inspectionGateError,
  type InspectionEvaluation,
} from "@/lib/inspection-standard";
import {
  getMechanicBookingById,
  getMechanicBookings,
  updateMechanicBookingStatus,
} from "@/lib/mechanics-store";
import { syncTicket, ticketStatusForMechanicBooking } from "@/lib/tickets";
import { publishStatusChange } from "@/lib/comms/status-events";
import type { RepairReport } from "@/lib/types";
import { mechanicBookingUpdateSchema } from "@/lib/validation";

export async function GET() {
  try {
    await requirePermission("mechanic_bookings", "view");
    return NextResponse.json(await getMechanicBookings());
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
    const agent = await requirePermission("mechanic_bookings", "edit");
    const body = await request.json();
    const parsed = mechanicBookingUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request" },
        { status: 400 },
      );
    }
    const d = parsed.data;
    if (!d.status && !d.repairReport) {
      return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
    }

    const existing = await getMechanicBookingById(d.id);
    if (!existing) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    // Repair report: server derives the post-repair inspection score from the checklist.
    let repairReport: RepairReport | undefined;
    let evaluation: InspectionEvaluation | undefined;
    if (d.repairReport) {
      const inspection = d.repairReport.inspection
        ? buildInspection(d.repairReport.inspection)
        : undefined;
      if (inspection) evaluation = evaluateInspection(inspection);
      repairReport = {
        summary: d.repairReport.summary.trim(),
        parts: d.repairReport.parts?.trim() || undefined,
        cost: d.repairReport.cost,
        completedAt: new Date().toISOString(),
        inspection,
      };
    }

    // Gate: a job can only be marked completed with a repair report whose
    // post-repair inspection meets the Ignite RV standard.
    if (d.status === "completed") {
      const report = repairReport ?? existing.repairReport;
      if (!report) {
        return NextResponse.json(
          {
            error:
              "Add a repair report before completing this booking: include the work done and the post-repair inspection.",
          },
          { status: 400 },
        );
      }
      const finalEval =
        evaluation ??
        evaluateInspection(
          repairReport?.inspection ?? existing.repairReport?.inspection,
        );
      if (!finalEval.ok) {
        return NextResponse.json(
          {
            error: `Cannot complete the job: ${inspectionGateError(finalEval)}`,
            evaluation: finalEval,
          },
          { status: 400 },
        );
      }
      evaluation = finalEval;
    }

    const updated = await updateMechanicBookingStatus(d.id, d.status, repairReport);
    if (!updated) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }
    await syncTicket(
      "mechanicBookingId",
      updated.id,
      ticketStatusForMechanicBooking(updated.status),
      `Booking status: ${updated.status}`,
    );
    await logAudit(agent, `mechanic_booking.${updated.status}`, "mechanic_booking", updated.id, {
      ...(repairReport ? { repairReport: "saved" } : {}),
      ...(evaluation ? { score: String(evaluation.score) } : {}),
    });

    // Customer-facing event (M1): the subscriber writes the account row and email.
    await publishStatusChange({
      entityType: "job",
      entityId: updated.id,
      from: existing.status,
      to: updated.status,
      actorId: agent.id,
    });
    return NextResponse.json({
      ...updated,
      evaluation:
        evaluation ??
        (updated.repairReport?.inspection
          ? evaluateInspection(updated.repairReport.inspection)
          : undefined),
    });
  } catch (e) {
    return apiError(e);
  }
}
