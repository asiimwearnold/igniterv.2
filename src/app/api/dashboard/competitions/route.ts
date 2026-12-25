import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { COMPETITIONS } from "@/data/badges";
import { standingsFor } from "@/lib/achievements";
import { getEntries } from "@/lib/competitions-store";
import { getEnrollments } from "@/lib/enrollments-store";

/** GET — ops view of competitions and their leaderboards. */
export async function GET() {
  try {
    await requirePermission("students", "view");
    const [entries, enrollments] = await Promise.all([
      getEntries(),
      getEnrollments(),
    ]);
    const competitions = COMPETITIONS.map((c) => ({
      ...c,
      entrants: entries.filter((e) => e.competitionId === c.id).length,
      leaderboard: standingsFor(c.id, entries, enrollments),
    }));
    return NextResponse.json({ competitions });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500 },
    );
  }
}
