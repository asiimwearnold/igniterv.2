import { NextResponse } from "next/server";
import { createAgent, deactivateAgent, getAgents } from "@/lib/agents";
import { requirePermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { agentCreateSchema } from "@/lib/validation";
import type { Agent } from "@/lib/types";

function publicAgent(agent: Agent) {
  return {
    id: agent.id,
    name: agent.name,
    email: agent.email,
    role: agent.role,
    phone: agent.phone,
    active: agent.active,
    createdAt: agent.createdAt,
  };
}

export async function GET() {
  try {
    await requirePermission("agents", "view");
    const agents = await getAgents();
    return NextResponse.json(agents.map(publicAgent));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    const status = msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("agents", "edit");
    const body = await request.json();
    const parsed = agentCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid data" }, { status: 400 });
    }
    const agent = await createAgent(parsed.data);
    await logAudit(actor, "agent.create", "agent", agent.id, {
      email: agent.email,
      role: agent.role,
    });
    return NextResponse.json(publicAgent(agent), { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    const status =
      msg === "Email already exists"
        ? 409
        : msg === "Unauthorized"
          ? 401
          : msg === "Forbidden"
            ? 403
            : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}

export async function DELETE(request: Request) {
  try {
    const actor = await requirePermission("agents", "delete");
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
    const agent = await deactivateAgent(id);
    if (!agent) return NextResponse.json({ error: "Not found" }, { status: 404 });
    await logAudit(actor, "agent.deactivate", "agent", agent.id, {
      email: agent.email,
    });
    return NextResponse.json({ success: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    const status = msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
