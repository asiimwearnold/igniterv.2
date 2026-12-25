import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { getAuditEntries } from "@/lib/audit";

/** Admin-only audit trail feed (most recent first). */
export async function GET(request: Request) {
  try {
    await requirePermission("audit", "view");
    const raw = Number(new URL(request.url).searchParams.get("limit") ?? 200);
    const limit = Number.isFinite(raw) ? Math.min(500, Math.max(1, Math.round(raw))) : 200;
    return NextResponse.json(await getAuditEntries(limit));
  } catch (e) {
    return apiError(e);
  }
}
