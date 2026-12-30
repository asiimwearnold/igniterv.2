import { logAudit } from "@/lib/audit";
import { createStaffNotification } from "@/lib/notifications-store";
import { listPayouts, patchPayout } from "@/lib/payouts-store";
import { formatUGX } from "@/lib/pricing";

/**
 * payouts:due (phase M2, finding V2-20).
 *
 * A vendor payout carries a `dueDate` (T+2 business days after the order
 * completed) but nothing ever looked at it: the row sat "pending" with no
 * signal until somebody opened the payouts panel.
 *
 * When the due date arrives this job raises one ops notification ("PO-… is due")
 * and stamps `dueNotifiedAt` so it is never repeated. It does not approve or
 * pay anything: approving stays an admin action on the payouts panel.
 */
export async function payoutsDue(
  now: Date,
): Promise<{ processed: number; detail?: string }> {
  const today = now.toISOString().slice(0, 10);
  const payouts = await listPayouts();
  const due = payouts.filter(
    (p) => p.status === "pending" && p.dueDate <= today && !p.dueNotifiedAt,
  );

  let processed = 0;
  for (const payout of due) {
    const stamped = await patchPayout(payout.id, { dueNotifiedAt: now.toISOString() });
    if (!stamped) continue;

    await createStaffNotification({
      audience: "ops",
      title: "Payout due",
      body: `${payout.ref} · ${payout.providerName} · ${formatUGX(payout.net)} was due ${payout.dueDate}. Approve it on the payouts panel.`,
      href: "/dashboard/payouts",
      entityType: "payout",
      entityId: payout.id,
    }).catch((err) => console.error("[jobs] payouts:due notification failed:", err));

    await logAudit(null, "payout.due", "payout", payout.id, {
      dueDate: payout.dueDate,
      net: String(payout.net),
    }).catch((err) => console.error("[jobs] payouts:due audit failed:", err));

    processed += 1;
  }

  return {
    processed,
    detail: processed ? `flagged ${processed} payout(s) due` : undefined,
  };
}
