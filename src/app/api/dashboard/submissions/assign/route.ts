import { NextResponse } from "next/server";
import { assignSubmission } from "@/lib/store";
import { requirePermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const assignSchema = z.object({
  id: z.string().min(1).max(80),
  agentId: z.string().nullable(),
});

export async function PATCH(request: Request) {
  try {
    const agent = await requirePermission("leads", "assign");
    const body = await request.json();
    const parsed = assignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const updated = await assignSubmission(
      parsed.data.id,
      parsed.data.agentId,
      { id: agent.id, name: agent.name },
    );
    if (!updated) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    await logAudit(agent, "ticket.assign", "submission", updated.id, {
      assignee: parsed.data.agentId ?? "unassigned",
    });
    return NextResponse.json(updated);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500 });
  }
}
