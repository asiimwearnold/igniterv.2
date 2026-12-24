import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { getCallSession, patchCallSession, sameParty } from "@/lib/calls-store";
import { getRequestParties } from "@/lib/call-auth";

/** POST — either party ends an active/ringing call. */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const parties = await getRequestParties();
    if (parties.length === 0) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { id } = await params;
    const call = await getCallSession(id);
    if (!call) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const isCaller = parties.some((p) => sameParty(call.caller, p));
    const isCallee = parties.some((p) => sameParty(call.callee, p));
    if (!isCaller && !isCallee) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (call.status !== "ringing" && call.status !== "accepted") {
      return NextResponse.json({ call });
    }
    const updated = await patchCallSession(id, {
      status: "ended",
      endedAt: Date.now(),
      endedBy: isCaller ? "caller" : "callee",
    });
    return NextResponse.json({ call: updated });
  } catch (e) {
    return apiError(e);
  }
}
