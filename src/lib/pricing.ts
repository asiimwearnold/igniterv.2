const DAY_MS = 24 * 60 * 60 * 1000;

/** Calendar days for a rental. Same-day pickup counts as one day. */
export function calcRentalDays(startDate: string, endDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  return Math.max(1, Math.round((end - start) / DAY_MS));
}

/** Rental total. Uses the weekly rate for full weeks when it is cheaper. */
export function calcRentalTotal(
  days: number,
  dailyRate: number,
  weeklyRate?: number,
): number {
  if (days <= 0) return 0;
  if (weeklyRate && weeklyRate > 0) {
    const weeks = Math.floor(days / 7);
    const remainder = days % 7;
    const weeklyTotal = weeks * weeklyRate + remainder * dailyRate;
    const dailyTotal = days * dailyRate;
    return Math.min(weeklyTotal, dailyTotal);
  }
  return days * dailyRate;
}

/** Display format used across inventory: "UGX 85,000,000". */
export function formatUGX(value: number): string {
  return `UGX ${Math.round(value).toLocaleString("en-US")}`;
}

/** Display format for daily/weekly rates: "UGX 250,000/day". */
export function formatRate(value: number, suffix = "/day"): string {
  return `${formatUGX(value)}${suffix}`;
}
