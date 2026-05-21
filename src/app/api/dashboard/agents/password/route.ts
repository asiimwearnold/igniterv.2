import { NextResponse } from "next/server";
import { updateAgentPassword } from "@/lib/agents";
import { getSessionAgent } from "@/lib/auth";
import { z } from "zod";

const schema = z.object({
  agentId: z.string().optional(), // admin can pass a target; agents change their own
  currentPassword: z.string().min(1).optional(),
  newPassword: z.string().min(6),
});

export async function PATCH(request: Request) {
  try {
    const me = await getSessionAgent();
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const targetId = parsed.data.agentId ?? me.id;

    // Only admins can change another agent's password
    if (targetId !== me.id && me.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Non-admins must verify their current password
    if (me.role !== "admin" || targetId === me.id) {
      if (!parsed.data.currentPassword) {
        return NextResponse.json({ error: "Current password required" }, { status: 400 });
      }
      const { verifyAgentLogin } = await import("@/lib/agents");
      const valid = await verifyAgentLogin(me.email, parsed.data.currentPassword);
      if (!valid) {
        return NextResponse.json({ error: "Current password is incorrect" }, { status: 401 });
      }
    }

    const updated = await updateAgentPassword(targetId, parsed.data.newPassword);
    if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });

    return NextResponse.json({ success: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
