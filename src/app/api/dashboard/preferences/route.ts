import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionAgent } from "@/lib/auth";
import { setAgentTheme } from "@/lib/agents";
import { getBandBackdrop } from "@/lib/band-backdrop";
import { gaugeTheme, isGaugeTheme } from "@/lib/gauge-themes";

const schema = z.object({ theme: z.string() });

/**
 * The signed-in agent's dashboard preferences: their own gauge theme and the
 * shared band photo (read-only here; it is rendered in the band for everyone).
 */
export async function GET() {
  try {
    const me = await getSessionAgent();
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const band = await getBandBackdrop();
    return NextResponse.json({
      theme: gaugeTheme(me.theme).slug,
      backdrop: band?.url ?? null,
      backdropFocus: band ? band.focus : null,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/** Update the gauge theme picked on the workload band knob. */
export async function PATCH(request: Request) {
  try {
    const me = await getSessionAgent();
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    if (!isGaugeTheme(parsed.data.theme)) {
      return NextResponse.json({ error: "Unknown gauge theme" }, { status: 400 });
    }

    const updated = await setAgentTheme(me.id, parsed.data.theme);
    if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });

    return NextResponse.json({ theme: gaugeTheme(updated.theme).slug });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
