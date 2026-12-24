import { promises as fs } from "fs";
import path from "path";
import type {
  Mechanic,
  MechanicBooking,
  MechanicBookingStatus,
  RepairReport,
} from "./types";

const MECHANICS_PATH = path.join(process.cwd(), "data", "mechanics.json");
const BOOKINGS_PATH = path.join(process.cwd(), "data", "mechanic-bookings.json");

type MechanicsFile = { mechanics: Mechanic[] };
type MechanicBookingsFile = { bookings: MechanicBooking[] };

const now = new Date().toISOString();

const DEFAULT_MECHANICS: Mechanic[] = [
  {
    id: "mech-ssemakula",
    name: "Patrick Ssemakula",
    garage: "Ssemakula Auto Works",
    specialty: "Toyota, Subaru & Mazda specialists",
    bio: "Workshop in Nakawa Industrial Area focused on Toyota, Subaru and Mazda — routine servicing, engine diagnostics, brakes and suspension, and AC work.",
    services: [
      "Full service & oil change",
      "Diagnostics & inspection",
      "Brakes & suspension",
      "AC & cooling",
    ],
    location: "Nakawa Industrial Area",
    rating: 4.9,
    reviews: 214,
    jobsDone: 1840,
    priceFrom: 85000,
    phone: "+256772436362",
    available: true,
    featured: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: "mech-kirumira",
    name: "Grace Atim",
    garage: "Kirumira Auto Clinic",
    specialty: "Engine diagnostics & auto electrical",
    bio: "Auto clinic on Kira Road, Bukoto specialising in engine diagnostics and auto electrical work, alongside routine servicing, cooling and AC repairs.",
    services: [
      "Diagnostics & inspection",
      "Electrical & battery",
      "AC & cooling",
      "Full service & oil change",
    ],
    location: "Kira Road, Bukoto",
    rating: 4.8,
    reviews: 168,
    jobsDone: 1210,
    priceFrom: 70000,
    available: true,
    featured: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: "mech-kololo",
    name: "Moses Okello",
    garage: "Kololo Tyre & Alignment Bay",
    specialty: "Tyres, alignment & suspension",
    bio: "Tyre and alignment bay on Acacia Avenue, Kololo. Tyres, balancing, alignment and suspension checks, plus car wash and detailing.",
    services: [
      "Tyres & wheel alignment",
      "Brakes & suspension",
      "Car wash & detailing",
    ],
    location: "Kololo, Acacia Avenue",
    rating: 4.7,
    reviews: 132,
    jobsDone: 960,
    priceFrom: 40000,
    available: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: "mech-muyenga",
    name: "Ibrahim Kato",
    garage: "Muyenga Mobile Mechanics",
    specialty: "Mobile service — we come to you",
    bio: "Mobile mechanic covering Muyenga and nearby neighbourhoods — we come to you for servicing, diagnostics, electrical checks and brakes.",
    services: [
      "Full service & oil change",
      "Diagnostics & inspection",
      "Electrical & battery",
      "Brakes & suspension",
    ],
    location: "Muyenga & surrounds",
    rating: 4.8,
    reviews: 143,
    jobsDone: 720,
    priceFrom: 95000,
    available: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    id: "mech-nansana",
    name: "Sarah Nabukenya",
    garage: "Nansana Body & Paint",
    specialty: "Bodywork, paint & panel beating",
    bio: "Body and paint shop on Hoima Road, Nansana handling panel beating, respray, dent removal and detailing.",
    services: ["Bodywork & paint", "Car wash & detailing"],
    location: "Nansana, Hoima Road",
    rating: 4.6,
    reviews: 97,
    jobsDone: 640,
    priceFrom: 120000,
    available: true,
    createdAt: now,
    updatedAt: now,
  },
];

async function ensureMechanics(): Promise<MechanicsFile> {
  try {
    const raw = await fs.readFile(MECHANICS_PATH, "utf-8");
    const parsed = JSON.parse(raw) as MechanicsFile;
    return { mechanics: parsed.mechanics ?? [] };
  } catch {
    const seed: MechanicsFile = { mechanics: DEFAULT_MECHANICS };
    await fs.mkdir(path.dirname(MECHANICS_PATH), { recursive: true });
    await fs.writeFile(MECHANICS_PATH, JSON.stringify(seed, null, 2));
    return seed;
  }
}

async function writeMechanics(data: MechanicsFile) {
  await fs.mkdir(path.dirname(MECHANICS_PATH), { recursive: true });
  await fs.writeFile(MECHANICS_PATH, JSON.stringify(data, null, 2));
}

async function ensureMechanicBookings(): Promise<MechanicBookingsFile> {
  try {
    const raw = await fs.readFile(BOOKINGS_PATH, "utf-8");
    const parsed = JSON.parse(raw) as MechanicBookingsFile;
    return { bookings: parsed.bookings ?? [] };
  } catch {
    const empty: MechanicBookingsFile = { bookings: [] };
    await fs.mkdir(path.dirname(BOOKINGS_PATH), { recursive: true });
    await fs.writeFile(BOOKINGS_PATH, JSON.stringify(empty, null, 2));
    return empty;
  }
}

async function writeMechanicBookings(data: MechanicBookingsFile) {
  await fs.mkdir(path.dirname(BOOKINGS_PATH), { recursive: true });
  await fs.writeFile(BOOKINGS_PATH, JSON.stringify(data, null, 2));
}

export async function getMechanics(): Promise<Mechanic[]> {
  const data = await ensureMechanics();
  return data.mechanics.sort((a, b) => {
    if (a.featured && !b.featured) return -1;
    if (!a.featured && b.featured) return 1;
    return b.rating - a.rating;
  });
}

export async function getMechanicById(id: string): Promise<Mechanic | null> {
  const data = await ensureMechanics();
  return data.mechanics.find((m) => m.id === id) ?? null;
}

export async function upsertMechanic(
  item: Omit<Mechanic, "createdAt" | "updatedAt"> & { createdAt?: string },
): Promise<Mechanic> {
  const data = await ensureMechanics();
  const stamp = new Date().toISOString();
  const idx = data.mechanics.findIndex((m) => m.id === item.id);
  if (idx >= 0) {
    data.mechanics[idx] = { ...data.mechanics[idx], ...item, updatedAt: stamp };
    await writeMechanics(data);
    return data.mechanics[idx];
  }
  const entry: Mechanic = {
    ...item,
    createdAt: item.createdAt ?? stamp,
    updatedAt: stamp,
  };
  data.mechanics.push(entry);
  await writeMechanics(data);
  return entry;
}

export async function deleteMechanic(id: string): Promise<boolean> {
  const data = await ensureMechanics();
  const len = data.mechanics.length;
  data.mechanics = data.mechanics.filter((m) => m.id !== id);
  if (data.mechanics.length === len) return false;
  await writeMechanics(data);
  return true;
}

export async function getMechanicBookings(): Promise<MechanicBooking[]> {
  const data = await ensureMechanicBookings();
  return data.bookings.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function addMechanicBooking(
  input: Omit<MechanicBooking, "id" | "status" | "createdAt" | "updatedAt">,
): Promise<MechanicBooking> {
  const data = await ensureMechanicBookings();
  const stamp = new Date().toISOString();
  const entry: MechanicBooking = {
    ...input,
    id: crypto.randomUUID(),
    status: "pending",
    createdAt: stamp,
    updatedAt: stamp,
  };
  data.bookings.push(entry);
  await writeMechanicBookings(data);
  return entry;
}

export async function getMechanicBookingById(
  id: string,
): Promise<MechanicBooking | null> {
  const data = await ensureMechanicBookings();
  return data.bookings.find((b) => b.id === id) ?? null;
}

export async function updateMechanicBookingStatus(
  id: string,
  status?: MechanicBookingStatus,
  repairReport?: RepairReport,
): Promise<MechanicBooking | null> {
  const data = await ensureMechanicBookings();
  const index = data.bookings.findIndex((b) => b.id === id);
  if (index === -1) return null;
  data.bookings[index] = {
    ...data.bookings[index],
    status: status ?? data.bookings[index].status,
    repairReport: repairReport ?? data.bookings[index].repairReport,
    updatedAt: new Date().toISOString(),
  };
  await writeMechanicBookings(data);
  return data.bookings[index];
}

/** Partner (mechanic) accept/decline of a booking request. */
export async function respondMechanicBooking(
  id: string,
  patch: {
    status: "confirmed" | "cancelled";
    quotedPrice?: number;
    partnerNote?: string;
  },
): Promise<MechanicBooking | null> {
  const data = await ensureMechanicBookings();
  const index = data.bookings.findIndex((b) => b.id === id);
  if (index === -1) return null;
  data.bookings[index] = {
    ...data.bookings[index],
    status: patch.status,
    quotedPrice: patch.quotedPrice ?? data.bookings[index].quotedPrice,
    partnerNote: patch.partnerNote ?? data.bookings[index].partnerNote,
    updatedAt: new Date().toISOString(),
  };
  await writeMechanicBookings(data);
  return data.bookings[index];
}
