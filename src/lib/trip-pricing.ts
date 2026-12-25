import type { TripSample, TripSummary } from "./types";

/** Distance between two WGS84 points, in kilometres (Haversine). */
export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Distance travelled over a sample list (sum of consecutive valid fixes). */
export function calcTripDistance(samples: TripSample[]): number {
  const valid = samples.filter(
    (s) => s.valid && Number.isFinite(s.lat) && Number.isFinite(s.lng),
  );
  let km = 0;
  for (let i = 1; i < valid.length; i++) {
    km += haversineKm(valid[i - 1].lat, valid[i - 1].lng, valid[i].lat, valid[i].lng);
  }
  return r2(km);
}

export function calcTripSummary(samples: TripSample[], durationS: number): TripSummary {
  const speeds = samples
    .filter((s) => s.valid)
    .map((s) => s.speedKph ?? 0)
    .filter((v) => Number.isFinite(v) && v >= 0);
  const maxSpeedKph = speeds.length ? Math.max(...speeds) : 0;
  const avgSpeedKph = speeds.length
    ? speeds.reduce((a, b) => a + b, 0) / speeds.length
    : 0;
  return {
    distanceKm: calcTripDistance(samples),
    maxSpeedKph: r1(maxSpeedKph),
    avgSpeedKph: r1(avgSpeedKph),
    durationS: Math.max(0, Math.round(durationS)),
  };
}

export const DEFAULT_INCLUDED_KM_PER_DAY = 100;

export type TripCostLine = { label: string; amount: number };

export type TripCost = {
  base: number;
  excessKm: number;
  excessKmCharge: number;
  lateHours: number;
  lateHourCharge: number;
  total: number;
  lines: TripCostLine[];
};

/**
 * End-of-trip cost: the booked base total, plus excess-distance and late-return
 * charges. Defaults (when the listing does not set them): 100 km/day included,
 * excess at `dailyRate / 100` per km, late return at `dailyRate / 24` per hour.
 * The scheduled return is the end of the end date (23:59); anything after is
 * charged in whole hours.
 */
export function calcTripCost(input: {
  base: number;
  days: number;
  dailyRate: number;
  distanceKm: number;
  endDate: string; // YYYY-MM-DD
  endedAt?: string; // ISO
  includedKmPerDay?: number;
  excessKmRate?: number;
  lateHourRate?: number;
}): TripCost {
  const included = (input.includedKmPerDay ?? DEFAULT_INCLUDED_KM_PER_DAY) * input.days;
  const excessKm = Math.max(0, r2(input.distanceKm - included));
  const excessKmRate = input.excessKmRate ?? input.dailyRate / 100;
  const excessKmCharge = Math.round(excessKm * excessKmRate);

  const lateHourRate = input.lateHourRate ?? input.dailyRate / 24;
  const scheduledReturn = Date.parse(`${input.endDate}T23:59:59Z`);
  const endedMs = input.endedAt ? Date.parse(input.endedAt) : NaN;
  let lateHours = 0;
  if (Number.isFinite(endedMs) && Number.isFinite(scheduledReturn) && endedMs > scheduledReturn) {
    lateHours = Math.ceil((endedMs - scheduledReturn) / 3_600_000);
  }
  const lateHourCharge = Math.round(lateHours * lateHourRate);

  const base = Math.round(input.base);
  const total = base + excessKmCharge + lateHourCharge;
  const lines: TripCostLine[] = [{ label: "Base rental", amount: base }];
  if (excessKmCharge > 0) {
    lines.push({
      label: `Excess distance (${excessKm} km × ${Math.round(excessKmRate)}/km)`,
      amount: excessKmCharge,
    });
  }
  if (lateHourCharge > 0) {
    lines.push({ label: `Late return (${lateHours}h)`, amount: lateHourCharge });
  }

  return {
    base,
    excessKm,
    excessKmCharge,
    lateHours,
    lateHourCharge,
    total,
    lines,
  };
}
