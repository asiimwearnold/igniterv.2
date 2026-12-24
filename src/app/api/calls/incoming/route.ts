import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { incomingFor } from "@/lib/calls-store";
import { getSessionPartyIds } from "@/lib/call-auth";

/** GET — poll for a call ringing for the current user. */
export async function GET() {
  try {
    const parties = await getSessionPartyIds();
    if (parties.length === 0) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const call = await incomingFor(parties);
    return NextResponse.json({ call });
  } catch (e) {
    return apiError(e);
  }
}
