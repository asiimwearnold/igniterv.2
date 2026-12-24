import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { getCallSession, sameParty } from "@/lib/calls-store";
import { getRequestParties } from "@/lib/call-auth";

/** GET — poll a call's signaling state (offer/answer/ICE + status). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const parties = await getRequestParties();
    if (parties.length === 0) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { id } = await params;
    const call = await getCallSession(id);
    if (!call) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const inCall = parties.some((p) => sameParty(call.caller, p) || sameParty(call.callee, p));
    if (!inCall) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ call });
  } catch (e) {
    return apiError(e);
  }
}
