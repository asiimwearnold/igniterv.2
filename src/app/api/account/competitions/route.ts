import { NextResponse } from "next/server";
import { requireCustomer } from "@/lib/customer-auth";
import { COMPETITIONS } from "@/data/badges";
import { standingsFor } from "@/lib/achievements";
import { getEntries, getEntriesForCustomer } from "@/lib/competitions-store";
import { getEnrollments } from "@/lib/enrollments-store";

/** GET — competitions with the caller's join status and a live leaderboard. */
export async function GET() {
  try {
    const customer = await requireCustomer();
    const [entries, enrollments, myEntries] = await Promise.all([
      getEntries(),
      getEnrollments(),
      getEntriesForCustomer(customer.id),
    ]);

    const competitions = COMPETITIONS.map((c) => {
      const standings = standingsFor(c.id, entries, enrollments);
      const mine = standings.findIndex((s) => s.entry.customerId === customer.id);
      return {
        ...c,
        joined: myEntries.some((e) => e.competitionId === c.id),
        entrants: standings.length,
        rank: mine >= 0 ? mine + 1 : null,
        score: mine >= 0 ? standings[mine].score : 0,
        leaderboard: standings.slice(0, 10).map((s, i) => ({
          rank: i + 1,
          name: s.entry.name,
          score: s.score,
          me: s.entry.customerId === customer.id,
        })),
      };
    });

    return NextResponse.json({ competitions });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : 500 },
    );
  }
}
