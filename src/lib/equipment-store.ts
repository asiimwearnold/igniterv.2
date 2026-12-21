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
