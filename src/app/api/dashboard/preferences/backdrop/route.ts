import { NextResponse } from "next/server";
import { z } from "zod";
import { logAudit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth";
import {
  clearBandBackdrop,
  putBandBackdrop,
  setBandBackdropFocus,
} from "@/lib/band-backdrop";
import { rateLimit, tooManyRequests } from "@/lib/rate-limit";

const focusSchema = z.object({ focus: z.number().int().min(0).max(100) });

/**
 * Shared backdrop photo behind the workload band. Admin only: the band is one
 * card for every agent, so whoever changes it changes it for everyone. Each
 * agent's own car overlay is still picked on the band knob.
 */
function errorStatus(msg: string): number {
  return msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500;
}

/** Upload or replace the photo. */
export async function POST(request: Request) {
  try {
    const actor = await requirePermission("agents", "edit");
    const gate = rateLimit(`band-backdrop:${actor.id}`, 30, 10 * 60 * 1000);
    if (!gate.ok) return tooManyRequests(gate.retryAfterSeconds);
    const form = await request.formData().catch(() => null);
    const result = await putBandBackdrop(form?.get("file"), actor);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    await logAudit(actor, "settings.band_backdrop", "settings", "band-backdrop", {
      url: result.backdrop.url,
    });
    return NextResponse.json({
      backdrop: result.backdrop.url,
      backdropFocus: result.backdrop.focus,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: errorStatus(msg) });
  }
}

/**
 * Move the crop's vertical focus (0-100). The band shows a wide slice of the
 * photo; the slider in Settings picks which slice. Higher limit than uploads
 * because the slider saves while it is dragged.
 */
export async function PATCH(request: Request) {
  try {
    const actor = await requirePermission("agents", "edit");
    const gate = rateLimit(`band-backdrop-focus:${actor.id}`, 120, 10 * 60 * 1000);
    if (!gate.ok) return tooManyRequests(gate.retryAfterSeconds);
    const body = await request.json().catch(() => null);
    const parsed = focusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Focus must be a whole number from 0 to 100" },
        { status: 400 },
      );
    }
    const updated = await setBandBackdropFocus(parsed.data.focus, actor);
    if (!updated) {
      return NextResponse.json({ error: "No photo is set" }, { status: 404 });
    }
    await logAudit(actor, "settings.band_backdrop_focus", "settings", "band-backdrop", {
      focus: String(updated.focus),
    });
    return NextResponse.json({ backdrop: updated.url, backdropFocus: updated.focus });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: errorStatus(msg) });
  }
}

/** Remove the photo. Idempotent: removing when none is set is a no-op. */
export async function DELETE() {
  try {
    const actor = await requirePermission("agents", "edit");
    await clearBandBackdrop();
    await logAudit(actor, "settings.band_backdrop_cleared", "settings", "band-backdrop");
    return NextResponse.json({ backdrop: null });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: errorStatus(msg) });
  }
}
