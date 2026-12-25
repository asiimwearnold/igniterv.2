import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { requirePermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import {
  equipmentCommissionPct,
  getPayoutById,
  listPayouts,
  patchPayout,
} from "@/lib/payouts-store";
import { payoutActionSchema } from "@/lib/validation";

/** Ops/Admin: the vendor payout ledger (created when orders complete). */
export async function GET() {
  try {
    const agent = await requirePermission("payouts", "view");
    return NextResponse.json({
      payouts: await listPayouts(),
      commissionPct: equipmentCommissionPct(),
      canApprove: agent.role === "admin",
    });
  } catch (e) {
    return apiError(e);
  }
}

/**
 * Ops/Admin actions:
 *   approve   — approve a scheduled payout (pending → approved)
 *   mark_paid — record the payout transfer (→ paid, idempotent)
 */
export async function PATCH(request: Request) {
  try {
    const agent = await requirePermission("payouts", "edit");
    const parsed = payoutActionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const payout = await getPayoutById(parsed.data.id);
    if (!payout) {
      return NextResponse.json({ error: "Payout not found" }, { status: 404 });
    }
    const stamp = new Date().toISOString();

    if (parsed.data.action === "approve") {
      if (payout.status !== "pending") {
        return NextResponse.json(
          { error: "Only a scheduled payout can be approved" },
          { status: 409 },
        );
      }
      const updated = await patchPayout(payout.id, {
        status: "approved",
        approvedAt: stamp,
      });
      await logAudit(agent, "payout.approve", "payout", payout.id, {
        net: String(payout.net),
        providerId: payout.providerId,
      });
      return NextResponse.json(updated);
    }

    // mark_paid — already paid is a harmless no-op
    if (payout.status === "paid") return NextResponse.json(payout);
    const updated = await patchPayout(payout.id, {
      status: "paid",
      approvedAt: payout.approvedAt ?? stamp,
      paidAt: stamp,
    });
    await logAudit(agent, "payout.paid", "payout", payout.id, {
      net: String(payout.net),
      providerId: payout.providerId,
    });
    return NextResponse.json(updated);
  } catch (e) {
    return apiError(e);
  }
}
