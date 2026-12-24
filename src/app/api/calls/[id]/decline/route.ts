import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { getCallSession, patchCallSession, sameParty } from "@/lib/calls-store";
import { getCustomerParty, getProviderParty } from "@/lib/call-auth";

/** POST — callee declines a ringing call. */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const party = (await getCustomerParty()) ?? (await getProviderParty());
    if (!party) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { id } = await params;
    const call = getCallSession(id);
    if (!call) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (!sameParty(call.callee, party)) {
      return NextResponse.json({ error: "Only the callee can decline" }, { status: 403 });
    }
    if (call.status !== "ringing") return NextResponse.json({ call });
    const updated = patchCallSession(id, {
      status: "declined",
      endedAt: Date.now(),
      endedBy: "callee",
    });
    return NextResponse.json({ call: updated });
  } catch (e) {
    return apiError(e);
  }
}
