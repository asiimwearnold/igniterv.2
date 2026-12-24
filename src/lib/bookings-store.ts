import { promises as fs } from "fs";
import path from "path";
import type { Booking, BookingStatus, PaymentStatus } from "./types";

const BOOKINGS_PATH = path.join(process.cwd(), "data", "bookings.json");

type BookingsFile = { bookings: Booking[] };

/** Statuses that physically hold the item and therefore block overlapping dates. */
const BLOCKING_STATUSES: BookingStatus[] = ["confirmed", "active"];

async function ensureBookings(): Promise<BookingsFile> {
  try {
    const raw = await fs.readFile(BOOKINGS_PATH, "utf-8");
    const parsed = JSON.parse(raw) as BookingsFile;
    return { bookings: parsed.bookings ?? [] };
  } catch {
    const empty: BookingsFile = { bookings: [] };
    await fs.mkdir(path.dirname(BOOKINGS_PATH), { recursive: true });
    await fs.writeFile(BOOKINGS_PATH, JSON.stringify(empty, null, 2));
    return empty;
  }
}

async function writeBookings(data: BookingsFile) {
  await fs.mkdir(path.dirname(BOOKINGS_PATH), { recursive: true });
  await fs.writeFile(BOOKINGS_PATH, JSON.stringify(data, null, 2));
}

export async function getBookings(): Promise<Booking[]> {
  const data = await ensureBookings();
  return data.bookings.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function getBookingById(id: string): Promise<Booking | null> {
  const data = await ensureBookings();
  return data.bookings.find((b) => b.id === id) ?? null;
}

/** Inclusive calendar-day overlap test on YYYY-MM-DD strings. */
export function datesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  return startA <= endB && startB <= endA;
}

export async function findBookingConflict(
  itemId: string,
  startDate: string,
  endDate: string,
  excludeId?: string,
): Promise<Booking | null> {
  const bookings = await getBookings();
  return (
    bookings.find(
      (b) =>
        b.itemId === itemId &&
        b.id !== excludeId &&
        BLOCKING_STATUSES.includes(b.status) &&
        datesOverlap(startDate, endDate, b.startDate, b.endDate),
    ) ?? null
  );
}

export async function addBooking(
  input: Omit<Booking, "id" | "status" | "createdAt" | "updatedAt">,
): Promise<Booking> {
  const data = await ensureBookings();
  const stamp = new Date().toISOString();
  const entry: Booking = {
    ...input,
    id: crypto.randomUUID(),
    status: "pending",
    createdAt: stamp,
    updatedAt: stamp,
  };
  data.bookings.push(entry);
  await writeBookings(data);
  return entry;
}

export class BookingConflictError extends Error {
  constructor() {
    super("Those dates are already booked for this item. Please choose different dates.");
    this.name = "BookingConflictError";
  }
}

export async function updateBookingStatus(
  id: string,
  status: BookingStatus,
): Promise<Booking | null> {
  const data = await ensureBookings();
  const index = data.bookings.findIndex((b) => b.id === id);
  if (index === -1) return null;

  const current = data.bookings[index];

  // Confirming or activating a booking must not clash with another held booking.
  if (BLOCKING_STATUSES.includes(status)) {
    const conflict = data.bookings.find(
      (b) =>
        b.id !== id &&
        b.itemId === current.itemId &&
        BLOCKING_STATUSES.includes(b.status) &&
        datesOverlap(current.startDate, current.endDate, b.startDate, b.endDate),
    );
    if (conflict) throw new BookingConflictError();
  }

  data.bookings[index] = {
    ...current,
    status,
    updatedAt: new Date().toISOString(),
  };
  await writeBookings(data);
  return data.bookings[index];
}

/** Mirror the linked payment's status onto the booking. */
export async function updateBookingPaymentStatus(
  id: string,
  paymentStatus: PaymentStatus,
): Promise<Booking | null> {
  const data = await ensureBookings();
  const index = data.bookings.findIndex((b) => b.id === id);
  if (index === -1) return null;
  data.bookings[index] = {
    ...data.bookings[index],
    paymentStatus,
    updatedAt: new Date().toISOString(),
  };
  await writeBookings(data);
  return data.bookings[index];
}
