import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { appendCallIce, getCallSession, patchCallSession, sameParty } from "@/lib/calls-store";
import { getRequestParties } from "@/lib/call-auth";
import { callSignalSchema } from "@/lib/validation";

/** POST — exchange offer / answer / ICE candidates during call setup. */
export async function POST(
  request: Request,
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

    const parsed = callSignalSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "Invalid signal" }, { status: 400 });
    const d = parsed.data;

    if (d.kind === "offer") {
      if (!isCaller) {
        return NextResponse.json({ error: "Only the caller sends an offer" }, { status: 403 });
      }
      if (!d.sdp) return NextResponse.json({ error: "Missing sdp" }, { status: 400 });
      await patchCallSession(id, { offer: { type: "offer", sdp: d.sdp } });
    } else if (d.kind === "answer") {
      if (!isCallee) {
        return NextResponse.json({ error: "Only the callee sends an answer" }, { status: 403 });
      }
      if (!d.sdp) return NextResponse.json({ error: "Missing sdp" }, { status: 400 });
      await patchCallSession(id, { answer: { type: "answer", sdp: d.sdp } });
    } else {
      if (!d.candidate) return NextResponse.json({ error: "Missing candidate" }, { status: 400 });
      await appendCallIce(id, isCaller ? "caller" : "callee", d.candidate);
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return apiError(e);
  }
}
