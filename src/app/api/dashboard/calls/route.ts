import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { requireAgent } from "@/lib/auth";
import { resolveClientTarget } from "@/lib/call-auth";
import { createCallSession } from "@/lib/calls-store";
import { rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { staffCallCreateSchema } from "@/lib/validation";

/** POST — staff calls any registered customer account (in-app, WebRTC). */
export async function POST(request: Request) {
  try {
    const agent = await requireAgent();
    const parsed = staffCallCreateSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: "customerId is required" }, { status: 400 });
    }
    const gate = rateLimit(`call:staff:${agent.id}`, 10, 60_000);
    if (!gate.ok) return tooManyRequests(gate.retryAfterSeconds);
    const callee = await resolveClientTarget(parsed.data.customerId);
    const call = await createCallSession({
      caller: { role: "staff", id: agent.id, name: agent.name },
      callee,
    });
    void logAudit(agent, "call.customer", "customer", callee.id, { callId: call.id });
    return NextResponse.json({ call }, { status: 201 });
  } catch (e) {
    const err = e as Error & { status?: number };
    if (err?.status) return NextResponse.json({ error: err.message }, { status: err.status });
    return apiError(e);
  }
}
