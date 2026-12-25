import { NextResponse } from "next/server";
import { requireAgent } from "@/lib/auth";
import { getEnrollments } from "@/lib/enrollments-store";

/** GET — every driving-school enrollment with its learning-path progress. */
export async function GET() {
  try {
    await requireAgent();
    return NextResponse.json(await getEnrollments());
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "Unauthorized" ? 401 : 500 });
  }
}
