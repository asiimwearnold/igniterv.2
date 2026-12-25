import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { resolveClientTarget } from "@/lib/call-auth";
import { createCallSession } from "@/lib/calls-store";
import { rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { staffCallCreateSchema } from "@/lib/validation";
import { getSubmissionById, recordLeadCall } from "@/lib/store";

/** POST — staff calls any registered customer account (in-app, WebRTC). */
export async function POST(request: Request) {
  try {
    const agent = await requirePermission("calls", "edit");
    const parsed = staffCallCreateSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: "customerId is required" }, { status: 400 });
    }
    const gate = rateLimit(`call:staff:${agent.id}`, 10, 60_000);
    if (!gate.ok) return tooManyRequests(gate.retryAfterSeconds);
    const callee = await resolveClientTarget(parsed.data.customerId);

    // Attribute the call to a specific lead when provided, and guard against
    // attributing it to a lead that belongs to a different account.
    if (parsed.data.submissionId) {
      const lead = await getSubmissionById(parsed.data.submissionId);
      if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });
      if (lead.customerId && lead.customerId !== callee.id) {
        return NextResponse.json(
          { error: "Lead does not belong to this customer" },
          { status: 400 },
        );
      }
    }

    const call = await createCallSession({
      caller: { role: "staff", id: agent.id, name: agent.name },
      callee,
      submissionId: parsed.data.submissionId,
    });
    if (parsed.data.submissionId) {
      await recordLeadCall(parsed.data.submissionId, { id: agent.id, name: agent.name }).catch(
        () => null,
      );
    }
    const meta: Record<string, string> = { callId: call.id };
    if (parsed.data.submissionId) meta.submissionId = parsed.data.submissionId;
    void logAudit(agent, "call.customer", "customer", callee.id, meta);
    return NextResponse.json({ call }, { status: 201 });
  } catch (e) {
    const err = e as Error & { status?: number };
    if (err?.status) return NextResponse.json({ error: err.message }, { status: err.status });
    return apiError(e);
  }
}
