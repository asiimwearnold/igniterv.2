import { promises as fs } from "fs";
import path from "path";
import type { CarRecord } from "./types";

const CARS_PATH = path.join(process.cwd(), "data", "cars.json");

type CarsFile = { cars: CarRecord[] };

const DEFAULT_CARS: CarRecord[] = [
  {
    id: "rav4",
    name: "Toyota RAV4",
    subtitle: "2024 · Petrol · Automatic",
    price: "UGX 85,000,000",
    priceValue: 85_000_000,
    specs: ["2.5L", "5 Seats", "AWD"],
    condition: "new",
    category: "suv",
    imageUrl:
      "/uploads/seed/1519641471654-76ce0107ad1b.jpg",
    listingMode: "sale_and_rent",
    dailyRate: 250_000,
    weeklyRate: 1_500_000,
    rentalDeposit: 500_000,
    featured: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "premio",
    name: "Toyota Premio",
    subtitle: "2019 · Petrol · Automatic",
    price: "UGX 28,500,000",
    priceValue: 28_500_000,
    specs: ["1.8L", "5 Seats", "2WD"],
    condition: "used",
    category: "sedan",
    imageUrl:
      "/uploads/seed/1621007947412-b84aacddff6d.jpg",
    listingMode: "sale_and_rent",
    dailyRate: 150_000,
    weeklyRate: 900_000,
    rentalDeposit: 300_000,
    featured: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "hilux",
    name: "Toyota Hilux",
    subtitle: "2023 · Diesel · Manual",
    price: "UGX 110,000,000",
    priceValue: 110_000_000,
    specs: ["2.8L", "5 Seats", "4WD"],
    condition: "new",
    category: "truck",
    imageUrl:
      "/uploads/seed/1533478716837-73109c1f7ddf.jpg",
    listingMode: "sale_and_rent",
    dailyRate: 350_000,
    weeklyRate: 2_100_000,
    rentalDeposit: 700_000,
    featured: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "forester",
    name: "Subaru Forester",
    subtitle: "2020 · Petrol · Auto CVT",
    price: "UGX 42,000,000",
    priceValue: 42_000_000,
    specs: ["2.0L", "5 Seats", "AWD"],
    condition: "used",
    category: "suv",
    imageUrl:
      "/uploads/seed/1606664515524-ed2f786a0bd6.jpg",
    listingMode: "sale_and_rent",
    dailyRate: 200_000,
    weeklyRate: 1_200_000,
    rentalDeposit: 400_000,
    featured: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

async function ensureCars(): Promise<CarsFile> {
  try {
    const raw = await fs.readFile(CARS_PATH, "utf-8");
    return JSON.parse(raw) as CarsFile;
  } catch {
    const seed: CarsFile = { cars: DEFAULT_CARS };
    await fs.mkdir(path.dirname(CARS_PATH), { recursive: true });
    await fs.writeFile(CARS_PATH, JSON.stringify(seed, null, 2));
    return seed;
  }
}

async function writeCars(data: CarsFile) {
  await fs.mkdir(path.dirname(CARS_PATH), { recursive: true });
  await fs.writeFile(CARS_PATH, JSON.stringify(data, null, 2));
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
