import { NextResponse } from "next/server";
import { getSubmissions, updateSubmissionStatus } from "@/lib/store";
import { requirePermission } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { statusUpdateSchema } from "@/lib/validation";
import { enrichSubmissions } from "@/lib/submissions-enrich";

export async function GET(request: Request) {
  try {
    const agent = await requirePermission("leads", "view");
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");
    const role = searchParams.get("role");
    const status = searchParams.get("status");

    let submissions = await getSubmissions();

    // sales_agents only see submissions assigned to them or unassigned
    if (agent.role !== "admin") {
      submissions = submissions.filter(
        (s) => !s.assignedAgentId || s.assignedAgentId === agent.id,
      );
    }

    if (type) submissions = submissions.filter((s) => s.type === type);
    if (role) submissions = submissions.filter((s) => s.role === role);
    if (status) submissions = submissions.filter((s) => s.status === status);

    return NextResponse.json(await enrichSubmissions(submissions));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const agent = await requirePermission("leads", "edit");
    const body = await request.json();
    const parsed = statusUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    // sales_agents can only update submissions assigned to them or unassigned
    if (agent.role !== "admin") {
      const all = await getSubmissions();
      const target = all.find((s) => s.id === parsed.data.id);
      if (target && target.assignedAgentId && target.assignedAgentId !== agent.id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const updated = await updateSubmissionStatus(
      parsed.data.id,
      parsed.data.status,
      { id: agent.id, name: agent.name },
    );

    if (!updated) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    await logAudit(agent, `ticket.${updated.status}`, "submission", updated.id, {
      type: updated.type,
    });
    return NextResponse.json(updated);
  } catch (e) {
    return apiError(e);
  }
}
