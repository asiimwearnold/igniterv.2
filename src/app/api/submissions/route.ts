import { NextResponse } from "next/server";
import { roleFromType } from "@/lib/types";
import { addSubmission } from "@/lib/store";
import { createEnrollment } from "@/lib/enrollments-store";
import { getCourseById, getCourseByName } from "@/data/packages";
import { getSessionCustomer } from "@/lib/customer-auth";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { submissionSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const gate = rateLimit(`form:submissions:${clientKey(request)}`, 20, 10 * 60 * 1000);
    if (!gate.ok) return tooManyRequests(gate.retryAfterSeconds);
    const body = await request.json();
    const parsed = submissionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid submission", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { type, name, phone, email, message, metadata } = parsed.data;
    const sessionCustomer = await getSessionCustomer().catch(() => null);

    const submission = await addSubmission({
      type,
      role: roleFromType(type),
      customerId: sessionCustomer?.id,
      name,
      phone,
      email: email || sessionCustomer?.email || undefined,
      message,
      metadata,
      source: "website",
    });

    // A driving-school enrolment also provisions a course with its full expected
    // learning path, so the student immediately sees progress in their account.
    if (type === "enrollment") {
      const courseId = metadata?.courseId || getCourseByName(metadata?.package ?? "")?.id;
      if (courseId && getCourseById(courseId)) {
        await createEnrollment({
          customerId: sessionCustomer?.id,
          name,
          phone,
          email: email || sessionCustomer?.email || undefined,
          courseId,
        }).catch(() => null);
      }
    }

    return NextResponse.json({ success: true, id: submission.id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
