import { NextResponse } from "next/server";

/**
 * Consistent API error responses: Unauthorized → 401, Forbidden → 403,
 * everything else → 500 (logged).
 */
export function apiError(e: unknown) {
  const msg = e instanceof Error ? e.message : "Error";
  const status = msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500;
  if (status === 500) console.error("[api] Unhandled error:", e);
  return NextResponse.json({ error: msg }, { status });
}
