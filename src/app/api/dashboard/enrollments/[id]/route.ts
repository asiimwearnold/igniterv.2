import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import {
  setEnrollmentStatus,
  updateEnrollmentStep,
} from "@/lib/enrollments-store";
import { z } from "zod";

const schema = z.object({
  stepId: z.string().min(1).max(80).optional(),
  stepStatus: z.enum(["not_started", "in_progress", "completed"]).optional(),
  enrollmentStatus: z.enum(["active", "paused", "completed", "cancelled"]).optional(),
});

/** PATCH — staff sign off a lesson step or change the enrollment status. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const agent = await requirePermission("students", "edit");
    const { id } = await params;
    const parsed = schema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    if (parsed.data.enrollmentStatus) {
      const updated = await setEnrollmentStatus(id, parsed.data.enrollmentStatus);
      if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });
      return NextResponse.json({ enrollment: updated });
    }

    if (parsed.data.stepId && parsed.data.stepStatus) {
      const updated = await updateEnrollmentStep(
        id,
        parsed.data.stepId,
        parsed.data.stepStatus,
        agent.name,
      );
      if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });
      return NextResponse.json({ enrollment: updated });
    }

    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500 },
    );
  }
}
