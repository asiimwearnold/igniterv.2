import { promises as fs } from "fs";
import path from "path";
import type { EquipmentRecord } from "./types";
import catalog from "@/data/equipment-catalog.json";

const EQUIPMENT_PATH = path.join(process.cwd(), "data", "equipment.json");

type EquipmentFile = { equipment: EquipmentRecord[] };

/** Canonical parts & accessories catalog, used when data/equipment.json is missing. */
const DEFAULT_EQUIPMENT = catalog.equipment as EquipmentRecord[];

async function ensureEquipment(): Promise<EquipmentFile> {
  try {
    const raw = await fs.readFile(EQUIPMENT_PATH, "utf-8");
    const parsed = JSON.parse(raw) as EquipmentFile;
    return { equipment: parsed.equipment ?? [] };
  } catch {
    const seed: EquipmentFile = { equipment: DEFAULT_EQUIPMENT };
    await fs.mkdir(path.dirname(EQUIPMENT_PATH), { recursive: true });
    await fs.writeFile(EQUIPMENT_PATH, JSON.stringify(seed, null, 2));
    return seed;
  }
}

async function writeEquipment(data: EquipmentFile) {
  await fs.mkdir(path.dirname(EQUIPMENT_PATH), { recursive: true });
  await fs.writeFile(EQUIPMENT_PATH, JSON.stringify(data, null, 2));
}

export async function getEquipment(): Promise<EquipmentRecord[]> {
  const data = await ensureEquipment();
  return data.equipment.sort((a, b) => {
    if (a.featured && !b.featured) return -1;
    if (!a.featured && b.featured) return 1;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export async function getEquipmentById(id: string): Promise<EquipmentRecord | null> {
  const data = await ensureEquipment();
  return data.equipment.find((e) => e.id === id) ?? null;
}

export async function upsertEquipment(
  item: Omit<EquipmentRecord, "createdAt" | "updatedAt"> & { createdAt?: string },
): Promise<EquipmentRecord> {
  const data = await ensureEquipment();
  const stamp = new Date().toISOString();
  const idx = data.equipment.findIndex((e) => e.id === item.id);
  if (idx >= 0) {
    data.equipment[idx] = {
      ...data.equipment[idx],
      ...item,
      updatedAt: stamp,
    };
    await writeEquipment(data);
    return data.equipment[idx];
  }
  const entry: EquipmentRecord = {
    ...item,
    createdAt: item.createdAt ?? stamp,
    updatedAt: stamp,
  };
  data.equipment.push(entry);
  await writeEquipment(data);
  return entry;
}

export async function deleteEquipment(id: string): Promise<boolean> {
  const data = await ensureEquipment();
  const len = data.equipment.length;
  data.equipment = data.equipment.filter((e) => e.id !== id);
  if (data.equipment.length === len) return false;
  await writeEquipment(data);
  return true;
}

export async function updateEquipmentImage(id: string, imageUrl: string) {
  const item = await getEquipmentById(id);
  if (!item) return null;
  return upsertEquipment({ ...item, imageUrl });
}

/**
 * Serializes stock mutations so two concurrent orders can never oversell the
 * same unit (read-check-write happens inside one queued task).
 */
let stockQueue: Promise<unknown> = Promise.resolve();

/**
 * Atomically validate + decrement stock for equipment order lines.
 * Items without a numeric `stock` are treated as unlimited (legacy rows).
 * When stock reaches 0 the item is marked unavailable (sold out).
 */
export async function reserveEquipmentStock(
  lines: { listingId: string; quantity: number }[],
): Promise<{ ok: true } | { ok: false; error: string }> {
  const run = stockQueue.catch(() => undefined).then(async () => {
    const data = await ensureEquipment();
    const updates: { idx: number; stock: number; available: boolean }[] = [];

    for (const line of lines) {
      const idx = data.equipment.findIndex((e) => e.id === line.listingId);
      if (idx === -1) continue; // not an equipment listing (cars live elsewhere)
      const item = data.equipment[idx];
      if (typeof item.stock !== "number") continue;
      if (item.stock <= 0) {
        return { ok: false as const, error: `${item.name} is out of stock.` };
      }
      if (item.stock < line.quantity) {
        return {
          ok: false as const,
          error: `Only ${item.stock} × ${item.name} left in stock.`,
        };
      }
      const next = item.stock - line.quantity;
      updates.push({
        idx,
        stock: next,
        available: next > 0 ? item.available !== false : false,
      });
    }

    if (updates.length === 0) return { ok: true as const };
    const stamp = new Date().toISOString();
    for (const update of updates) {
      data.equipment[update.idx] = {
        ...data.equipment[update.idx],
        stock: update.stock,
        available: update.available,
        updatedAt: stamp,
      };
    }
    await writeEquipment(data);
    return { ok: true as const };
  });
  stockQueue = run.catch(() => ({ ok: true as const }));
  return run;
}

/**
 * Put stock back when an order is cancelled. An item that sold out (stock 0,
 * unavailable) becomes available again; a manually hidden item stays hidden.
 */
export async function restoreEquipmentStock(
  lines: { listingId: string; quantity: number }[],
): Promise<void> {
  const run = stockQueue.catch(() => undefined).then(async () => {
    const data = await ensureEquipment();
    let changed = false;
    const stamp = new Date().toISOString();
    for (const line of lines) {
      const idx = data.equipment.findIndex((e) => e.id === line.listingId);
      if (idx === -1) continue;
      const item = data.equipment[idx];
      if (typeof item.stock !== "number") continue;
      const wasSoldOut = item.stock <= 0;
      data.equipment[idx] = {
        ...item,
        stock: item.stock + line.quantity,
        available: wasSoldOut && item.available === false ? true : item.available,
        updatedAt: stamp,
      };
      changed = true;
    }
    if (changed) await writeEquipment(data);
    return { ok: true as const };
  });
  stockQueue = run.catch(() => ({ ok: true as const }));
  await run;
}
