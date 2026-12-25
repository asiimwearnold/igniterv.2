import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { getSubmissionById } from "@/lib/store";
import { getCallLog } from "@/lib/calls-store";
import { getAgents } from "@/lib/agents";

/** GET — one lead with its progress timeline, call history, and caller names. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const agent = await requirePermission("leads", "view");
    const { id } = await params;
    const submission = await getSubmissionById(id);
    if (!submission) return NextResponse.json({ error: "Not found" }, { status: 404 });

    // Sales agents can only view leads assigned to them or unassigned.
    if (
      agent.role !== "admin" &&
      submission.assignedAgentId &&
      submission.assignedAgentId !== agent.id
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const calls = await getCallLog({ submissionId: id });
    const agents = await getAgents();
    const agentNames: Record<string, string> = {};
    for (const a of agents) agentNames[a.id] = a.name;

    return NextResponse.json({ submission, calls, agentNames });
  } catch (e) {
    return apiError(e);
  }
}
