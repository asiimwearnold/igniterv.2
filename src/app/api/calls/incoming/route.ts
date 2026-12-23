import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { incomingFor } from "@/lib/calls-store";
import { getCustomerParty, getProviderParty } from "@/lib/call-auth";

/** GET — poll for a call ringing for the current user. */
export async function GET() {
  try {
    const party = (await getCustomerParty()) ?? (await getProviderParty());
    if (!party) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const call = incomingFor(party);
    return NextResponse.json({ call });
  } catch (e) {
    return apiError(e);
  }
}
