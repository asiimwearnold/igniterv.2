import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { getCallSession, sameParty } from "@/lib/calls-store";
import { getCustomerParty, getProviderParty } from "@/lib/call-auth";

/** GET — poll a call's signaling state (offer/answer/ICE + status). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const party = (await getCustomerParty()) ?? (await getProviderParty());
    if (!party) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { id } = await params;
    const call = getCallSession(id);
    if (!call) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (!sameParty(call.caller, party) && !sameParty(call.callee, party)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json({ call });
  } catch (e) {
    return apiError(e);
  }
}
