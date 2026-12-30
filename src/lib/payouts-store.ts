import { readJson, updateJson } from "./json-db";
import { getProviderById } from "./providers-store";
import type { Order, Payout, PayoutStatus } from "./types";

const FILE = "payouts.json";

type PayoutsFile = { payouts: Payout[] };
const empty = (): PayoutsFile => ({ payouts: [] });

/** Equipment reseller commission: 12% default, awaiting §4.6 sign-off. */
export function equipmentCommissionPct(): number {
  const raw = Number(process.env.EQUIPMENT_COMMISSION_PCT ?? 12);
  if (!Number.isFinite(raw)) return 12;
  return Math.min(50, Math.max(0, raw));
}

/** YYYY-MM-DD after adding N business days (Mon–Fri; public holidays not modelled). */
export function addBusinessDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  let added = 0;
  while (added < days) {
    date.setUTCDate(date.getUTCDate() + 1);
    const dow = date.getUTCDay();
    if (dow !== 0 && dow !== 6) added += 1;
  }
  return date.toISOString().slice(0, 10);
}

function makeRef(): string {
  return `PO-${crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

export async function listPayouts(): Promise<Payout[]> {
  const data = await readJson(FILE, empty);
  return [...data.payouts].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function getPayoutById(id: string): Promise<Payout | null> {
  const data = await readJson(FILE, empty);
  return data.payouts.find((p) => p.id === id) ?? null;
}

export async function getPayoutsByProvider(providerId: string): Promise<Payout[]> {
  const payouts = await listPayouts();
  return payouts.filter((p) => p.providerId === providerId);
}

export async function patchPayout(
  id: string,
  patch: Partial<Pick<Payout, "status" | "approvedAt" | "paidAt" | "dueNotifiedAt">>,
): Promise<Payout | null> {
  let updated: Payout | null = null;
  await updateJson(FILE, empty, (data) => {
    const idx = data.payouts.findIndex((p) => p.id === id);
    if (idx === -1) return data;
    updated = {
      ...data.payouts[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    const payouts = [...data.payouts];
    payouts[idx] = updated;
    return { payouts };
  });
  return updated;
}

/**
 * Create vendor payout lines for a completed order: one line per reseller
 * owning equipment in the order, commission deducted, due T+2 business days
 * after completion. Idempotent per (orderId, providerId).
 */
export async function ensurePayoutsForCompletedOrder(
  order: Order,
): Promise<Payout[]> {
  const lines = order.items.filter(
    (item) => item.kind === "equipment" && item.providerId,
  );
  if (lines.length === 0) return [];

  const grouped = new Map<string, typeof lines>();
  for (const line of lines) {
    const key = line.providerId!;
    grouped.set(key, [...(grouped.get(key) ?? []), line]);
  }

  const pct = equipmentCommissionPct();
  const completedDate = new Date().toISOString().slice(0, 10);
  const dueDate = addBusinessDays(completedDate, 2);
  const orderRef = order.id.slice(0, 8).toUpperCase();

  const prepared: Payout[] = [];
  for (const [providerId, group] of grouped) {
    const provider = await getProviderById(providerId);
    const gross = group.reduce((sum, item) => sum + item.lineTotal, 0);
    const commission = Math.round((gross * pct) / 100);
    const stamp = new Date().toISOString();
    prepared.push({
      id: crypto.randomUUID(),
      ref: makeRef(),
      providerId,
      providerName: provider?.businessName ?? "Reseller",
      orderId: order.id,
      orderRef,
      description: group
        .map((item) => `${item.name} × ${item.quantity}`)
        .join(", "),
      gross,
      commissionPct: pct,
      commission,
      net: gross - commission,
      dueDate,
      status: "pending",
      createdAt: stamp,
      updatedAt: stamp,
    });
  }

  const created: Payout[] = [];
  await updateJson(FILE, empty, (data) => {
    const payouts = [...data.payouts];
    for (const entry of prepared) {
      const exists = payouts.some(
        (p) => p.orderId === entry.orderId && p.providerId === entry.providerId,
      );
      if (exists) continue;
      payouts.push(entry);
      created.push(entry);
    }
    return { payouts };
  });
  return created;
}

export function payoutTone(status: PayoutStatus): "pending" | "completed" | "cancelled" {
  if (status === "paid") return "completed";
  if (status === "approved") return "pending";
  return "pending";
}
