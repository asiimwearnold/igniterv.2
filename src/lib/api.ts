import { NextResponse } from "next/server";

/**
 * Consistent API error responses: Unauthorized → 401, Forbidden → 403,
 * everything else → 500 (logged).
 */
export function apiError(e: unknown) {
  const msg = e instanceof Error ? e.message : "Error";
  const custom = e instanceof Error ? (e as Error & { status?: number }).status : undefined;
  const status =
    custom ?? (msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500);
  if (status === 500) console.error("[api] Unhandled error:", e);
  return NextResponse.json({ error: msg }, { status });
}
