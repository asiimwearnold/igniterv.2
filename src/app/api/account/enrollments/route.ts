import { NextResponse } from "next/server";
import { requireCustomer } from "@/lib/customer-auth";
import { createEnrollment } from "@/lib/enrollments-store";
import { z } from "zod";

const schema = z.object({ courseId: z.string().min(1).max(40) });

/** POST — a signed-in customer enrols in a driving-school course. */
export async function POST(request: Request) {
  try {
    const customer = await requireCustomer();
    const parsed = schema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: "courseId is required" }, { status: 400 });
    }
    const enrollment = await createEnrollment({
      customerId: customer.id,
      name: customer.name,
      phone: customer.phone,
      email: customer.email,
      courseId: parsed.data.courseId,
    });
    if (!enrollment) {
      return NextResponse.json({ error: "Unknown course" }, { status: 400 });
    }
    return NextResponse.json({ enrollment }, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "Unauthorized" ? 401 : 500 });
  }
}
