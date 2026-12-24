import { readJson, writeJson } from "./json-db";
import type { CarRecord } from "./types";
import catalog from "@/data/cars-catalog.json";

const FILE = "cars.json";

type CarsFile = { cars: CarRecord[] };

/** Canonical vehicle catalog, used when data/cars.json is missing. */
const DEFAULT_CARS = catalog.cars as CarRecord[];
const empty = (): CarsFile => ({ cars: DEFAULT_CARS });

async function ensureCars(): Promise<CarsFile> {
  return readJson(FILE, empty);
}

async function writeCars(data: CarsFile) {
  await writeJson(FILE, data);
}

export async function getCars(): Promise<CarRecord[]> {
  const data = await ensureCars();
  return data.cars.sort((a, b) => {
    if (a.featured && !b.featured) return -1;
    if (!a.featured && b.featured) return 1;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export async function getCarById(id: string): Promise<CarRecord | null> {
  const data = await ensureCars();
  return data.cars.find((c) => c.id === id) ?? null;
}

export async function upsertCar(
  car: Omit<CarRecord, "createdAt" | "updatedAt"> & { createdAt?: string },
): Promise<CarRecord> {
  const data = await ensureCars();
  const now = new Date().toISOString();
  const idx = data.cars.findIndex((c) => c.id === car.id);
  if (idx >= 0) {
    data.cars[idx] = {
      ...data.cars[idx],
      ...car,
      updatedAt: now,
    };
    await writeCars(data);
    return data.cars[idx];
  }
  const entry: CarRecord = {
    ...car,
    createdAt: car.createdAt ?? now,
    updatedAt: now,
  };
  data.cars.push(entry);
  await writeCars(data);
  return entry;
}

export async function deleteCar(id: string): Promise<boolean> {
  const data = await ensureCars();
  const len = data.cars.length;
  data.cars = data.cars.filter((c) => c.id !== id);
  if (data.cars.length === len) return false;
  await writeCars(data);
  return true;
}

export async function updateCarImage(id: string, imageUrl: string) {
  const car = await getCarById(id);
  if (!car) return null;
  return upsertCar({ ...car, imageUrl });
}
