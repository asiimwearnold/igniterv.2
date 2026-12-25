import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { addLeadNote, setLeadFollowUp, logLeadCall } from "@/lib/store";
import { z } from "zod";

const activitySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("note"), note: z.string().trim().min(1).max(1000) }),
  z.object({ action: z.literal("follow_up"), date: z.string().max(20) }),
  z.object({ action: z.literal("log_call"), note: z.string().trim().max(500).optional() }),
]);

/**
 * POST — record lead progress: a note, a follow-up date, or an out-of-app call.
 * In-app calls are handled by the calls route; this covers guest leads and
 * desk-phone callbacks.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const agent = await requirePermission("leads", "edit");
    const { id } = await params;
    const parsed = activitySchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const actor = { id: agent.id, name: agent.name };
    let updated = null;
    if (parsed.data.action === "note") updated = await addLeadNote(id, actor, parsed.data.note);
    else if (parsed.data.action === "follow_up")
      updated = await setLeadFollowUp(id, actor, parsed.data.date);
    else updated = await logLeadCall(id, actor, parsed.data.note);

    if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(updated);
  } catch (e) {
    return apiError(e);
  }
}
