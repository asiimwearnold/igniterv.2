import { NextResponse } from "next/server";
import { requireCustomer } from "@/lib/customer-auth";
import { getEnrollmentById, updateEnrollmentStep } from "@/lib/enrollments-store";
import { belongsToCustomer } from "@/lib/customer-link";
import { getCourseById } from "@/data/packages";
import { z } from "zod";

const schema = z.object({
  stepId: z.string().min(1).max(80),
  status: z.enum(["in_progress", "completed", "not_started"]),
});

/** PATCH — a customer marks a self-paced theory step (practical needs an instructor). */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const customer = await requireCustomer();
    const { id } = await params;
    const parsed = schema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const enrollment = await getEnrollmentById(id);
    if (!enrollment || !belongsToCustomer(customer, enrollment)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const course = getCourseById(enrollment.courseId);
    const step = course?.path.find((s) => s.id === parsed.data.stepId);
    if (!step) return NextResponse.json({ error: "Unknown step" }, { status: 400 });
    if (step.kind !== "theory") {
      return NextResponse.json(
        { error: "This step is completed with your instructor" },
        { status: 403 },
      );
    }
    const updated = await updateEnrollmentStep(id, parsed.data.stepId, parsed.data.status);
    return NextResponse.json({ enrollment: updated });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "Unauthorized" ? 401 : 500 });
  }
}
