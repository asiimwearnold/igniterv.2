import type {
  Booking,
  CarRecord,
  TelemetryProviderName,
  TripSample,
  TripSummary,
  TripTelemetry,
} from "./types";
import { calcTripCost, calcTripSummary, type TripCost } from "./trip-pricing";

const KNOTS_TO_KPH = 1.852;

/** A swappable GPS source. Traccar (real devices / phone app) and a simulated
 *  "mock" provider share one shape, so the rest of the app never knows which
 *  is in use. See docs/trip-telemetry.md. */
export interface TelemetryProvider {
  name: TelemetryProviderName;
  /** Chronological sample history for a device over [from, to] (ISO). */
  getHistory(deviceId: string, from: string, to: string): Promise<TripSample[]>;
  /** Completed-trip summary from the provider, or null if unavailable. */
  getTripSummary(
    deviceId: string,
    from: string,
    to: string,
  ): Promise<TripSummary | null>;
}

// ── Mock provider (deterministic, clearly labelled "simulated") ─────────

const MOCK_START = { lat: 0.3136, lng: 32.5811 }; // Nakawa, Kampala

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

function mockSamples(seed: string, from: Date, to: Date): TripSample[] {
  const intervalMs = 15000;
  const out: TripSample[] = [];
  const seedN = (hash(seed) % 1000) / 1000;
  let lat = MOCK_START.lat + seedN * 0.01 - 0.005;
  let lng = MOCK_START.lng + seedN * 0.02 - 0.01;
  let heading = 90 + seedN * 120;
  const stepH = intervalMs / 3_600_000;
  for (let t = from.getTime(); t <= to.getTime(); t += intervalMs) {
    const elapsed = (t - from.getTime()) / 1000;
    const speedKph = Math.max(0, 28 + 14 * Math.sin(elapsed / 55 + seedN * 6.28));
    const distKm = speedKph * stepH;
    const latRad = (lat * Math.PI) / 180;
    lat += (distKm / 111.32) * Math.cos((heading * Math.PI) / 180);
    lng +=
      (distKm / (111.32 * Math.cos(latRad))) * Math.sin((heading * Math.PI) / 180);
    heading += 2.2;
    out.push({
      at: new Date(t).toISOString(),
      lat: Math.round(lat * 1e6) / 1e6,
      lng: Math.round(lng * 1e6) / 1e6,
      speedKph: Math.round(speedKph * 10) / 10,
      courseDeg: Math.round((((heading % 360) + 360) % 360)),
      altitudeM: 1180 + Math.round(20 * Math.sin(elapsed / 120)),
      accuracyM: 4,
      valid: true,
    });
  }
  return out;
}

export const mockProvider: TelemetryProvider = {
  name: "mock",
  async getHistory(deviceId, from, to) {
    return mockSamples(deviceId, new Date(from), new Date(to));
  },
  async getTripSummary(deviceId, from, to) {
    const samples = mockSamples(deviceId, new Date(from), new Date(to));
    const durationS = Math.max(
      0,
      (new Date(to).getTime() - new Date(from).getTime()) / 1000,
    );
    return calcTripSummary(samples, durationS);
  },
};

// ── Traccar provider (env-selected) ──────────────────────────────────────

function traccarConfig() {
  return {
    url: (process.env.TRACCAR_URL ?? "").replace(/\/+$/, ""),
    token: process.env.TRACCAR_TOKEN ?? "",
  };
}

type TraccarPosition = {
  valid?: boolean;
  fixTime?: string;
  latitude?: number;
  longitude?: number;
  speed?: number; // knots
  course?: number;
  altitude?: number;
  accuracy?: number;
  attributes?: { odometer?: number };
};

function toSample(p: TraccarPosition): TripSample {
  return {
    at: p.fixTime ?? "",
    lat: p.latitude ?? 0,
    lng: p.longitude ?? 0,
    speedKph:
      p.speed != null ? Math.round(p.speed * KNOTS_TO_KPH * 10) / 10 : undefined,
    courseDeg: p.course,
    altitudeM: p.altitude,
    accuracyM: p.accuracy,
    valid: p.valid !== false,
    odometerKm: typeof p.attributes?.odometer === "number" ? p.attributes.odometer : undefined,
  };
}

type TraccarReportTrip = {
  distance?: number; // metres
  maxSpeed?: number; // knots
  averageSpeed?: number; // knots
  duration?: number; // seconds
};

async function traccarGet<T>(path: string, params: URLSearchParams): Promise<T | null> {
  const { url, token } = traccarConfig();
  const res = await fetch(`${url}${path}?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as T;
}

export const traccarProvider: TelemetryProvider = {
  name: "traccar",
  async getHistory(deviceId, from, to) {
    const params = new URLSearchParams({
      deviceId,
      from: new Date(from).toISOString(),
      to: new Date(to).toISOString(),
    });
    const positions = await traccarGet<TraccarPosition[]>("/api/positions", params);
    if (!positions) return [];
    return positions
      .filter((p) => p.valid !== false)
      .map(toSample)
      .sort((a, b) => (a.at < b.at ? -1 : 1));
  },
  async getTripSummary(deviceId, from, to) {
    const params = new URLSearchParams({
      deviceId,
      from: new Date(from).toISOString(),
      to: new Date(to).toISOString(),
    });
    const trips = await traccarGet<TraccarReportTrip[]>("/api/reports/trips", params);
    const t = trips?.[0];
    if (!t) return null;
    return {
      distanceKm: Math.round((t.distance ?? 0) / 100) / 10,
      maxSpeedKph: Math.round((t.maxSpeed ?? 0) * KNOTS_TO_KPH * 10) / 10,
      avgSpeedKph: Math.round((t.averageSpeed ?? 0) * KNOTS_TO_KPH * 10) / 10,
      durationS: t.duration ?? 0,
    };
  },
};

export function selectedProviderName(): TelemetryProviderName {
  const { url, token } = traccarConfig();
  return url && token ? "traccar" : "mock";
}

export function getTelemetryProvider(name: TelemetryProviderName): TelemetryProvider {
  if (name === "traccar") {
    const { url, token } = traccarConfig();
    return url && token ? traccarProvider : mockProvider;
  }
  return mockProvider;
}

// ── Live trip view (customer + ops share one shape) ──────────────────────

export type TripView = {
  active: boolean;
  provider: TelemetryProviderName;
  simulated: boolean;
  startedAt?: string;
  endedAt?: string;
  live: TripSample | null;
  track: TripSample[];
  summary: TripSummary;
  cost: TripCost;
};

export async function buildTripView(
  booking: Booking,
  trip: TripTelemetry,
  car: CarRecord | null,
): Promise<TripView> {
  const provider = getTelemetryProvider(trip.provider);
  const deviceId = trip.deviceId ?? booking.id;
  const from = trip.startedAt ?? booking.startDate;
  const to = trip.endedAt ?? new Date().toISOString();

  const samples = await provider.getHistory(deviceId, from, to);
  const durationS = Math.max(
    0,
    (new Date(to).getTime() - new Date(from).getTime()) / 1000,
  );
  const summary = trip.summary ?? calcTripSummary(samples, durationS);
  const track = samples.slice(-200);
  const live = track.length ? track[track.length - 1] : null;

  const cost = calcTripCost({
    base: booking.total,
    days: booking.days,
    dailyRate: booking.dailyRate,
    distanceKm: summary.distanceKm,
    endDate: booking.endDate,
    endedAt: trip.endedAt,
    includedKmPerDay: car?.includedKmPerDay,
    excessKmRate: car?.excessKmRate,
    lateHourRate: car?.lateHourRate,
  });

  return {
    active: Boolean(trip.startedAt) && !trip.endedAt,
    provider: trip.provider,
    simulated: trip.provider === "mock",
    startedAt: trip.startedAt,
    endedAt: trip.endedAt,
    live,
    track,
    summary,
    cost,
  };
}
