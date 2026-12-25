import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { getEnrollments } from "@/lib/enrollments-store";

/** GET — every driving-school enrollment with its learning-path progress. */
export async function GET() {
  try {
    await requirePermission("students", "view");
    return NextResponse.json(await getEnrollments());
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500 },
    );
  }
}
