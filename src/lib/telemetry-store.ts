import { readJson, updateJson } from "./json-db";
import type {
  TelemetryProviderName,
  TripSummary,
  TripTelemetry,
} from "./types";

const FILE = "trip-telemetry.json";

type TelemetryFile = { trips: Record<string, TripTelemetry> };
const empty = (): TelemetryFile => ({ trips: {} });

export async function getTrip(bookingId: string): Promise<TripTelemetry | null> {
  const data = await readJson(FILE, empty);
  return data.trips[bookingId] ?? null;
}

export async function listTrips(): Promise<
  { bookingId: string; trip: TripTelemetry }[]
> {
  const data = await readJson(FILE, empty);
  return Object.entries(data.trips).map(([bookingId, trip]) => ({ bookingId, trip }));
}

export async function startTrip(
  bookingId: string,
  opts: {
    provider: TelemetryProviderName;
    deviceId?: string;
    startedAt?: string;
    startOdometerKm?: number;
  },
): Promise<TripTelemetry> {
  const trip: TripTelemetry = {
    provider: opts.provider,
    deviceId: opts.deviceId ?? bookingId,
    startedAt: opts.startedAt ?? new Date().toISOString(),
    startOdometerKm: opts.startOdometerKm,
  };
  await updateJson(FILE, empty, (data) => ({
    trips: { ...data.trips, [bookingId]: trip },
  }));
  return trip;
}

export async function endTrip(
  bookingId: string,
  opts: { endOdometerKm?: number; summary?: TripSummary },
): Promise<TripTelemetry | null> {
  let updated: TripTelemetry | null = null;
  await updateJson(FILE, empty, (data) => {
    const existing = data.trips[bookingId];
    if (!existing) return data;
    updated = {
      ...existing,
      endedAt: new Date().toISOString(),
      endOdometerKm: opts.endOdometerKm ?? existing.endOdometerKm,
      summary: opts.summary ?? existing.summary,
    };
    return { trips: { ...data.trips, [bookingId]: updated } };
  });
  return updated;
}
