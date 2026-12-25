import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { getCallLog } from "@/lib/calls-store";

/** GET — admin feed of staff-initiated calls (caller agent + customer + outcome). */
export async function GET(request: Request) {
  try {
    await requirePermission("calls", "view");
    const raw = Number(new URL(request.url).searchParams.get("limit") ?? 200);
    const limit = Number.isFinite(raw) ? Math.min(500, Math.max(1, Math.round(raw))) : 200;
    const calls = await getCallLog({ staffOnly: true, limit });
    return NextResponse.json(calls);
  } catch (e) {
    return apiError(e);
  }
}
