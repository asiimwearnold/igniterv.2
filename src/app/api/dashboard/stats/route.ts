import { NextResponse } from "next/server";
import { getDashboardStats, getAgentStats } from "@/lib/store";
import { requireAgent } from "@/lib/auth";

export async function GET() {
  try {
    const agent = await requireAgent();
    if (agent.role !== "sales_agent") {
      // Admins and operations agents see the full picture.
      const stats = await getDashboardStats();
      return NextResponse.json(stats);
    }
    // sales_agents get their own scoped stats
    const stats = await getAgentStats(agent.id);
    return NextResponse.json(stats);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "Unauthorized" ? 401 : 500 });
  }
}
