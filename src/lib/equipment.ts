import type { EquipmentRecord } from "./types";

type FitmentFields = Pick<
  EquipmentRecord,
  "vehicleType" | "vehicleMake" | "vehicleModel" | "yearFrom" | "yearTo"
>;

/** "2016–2021" · "2020+" · "up to 2014" · "" */
export function equipmentYearRange({
  yearFrom,
  yearTo,
}: Pick<EquipmentRecord, "yearFrom" | "yearTo">): string {
  if (yearFrom && yearTo) {
    return yearFrom === yearTo ? String(yearFrom) : `${yearFrom}–${yearTo}`;
  }
  if (yearFrom) return `${yearFrom}+`;
  if (yearTo) return `up to ${yearTo}`;
  return "";
}

/** "Toyota RAV4 · 2016–2021" · "Universal · 2000–2026" */
export function equipmentFitment(item: FitmentFields): string {
  const makeModel = [item.vehicleMake, item.vehicleModel]
    .filter(Boolean)
    .join(" ");
  const vehicle = makeModel || item.vehicleType || "";
  return [vehicle, equipmentYearRange(item)].filter(Boolean).join(" · ");
}

/** "Nov 2026" from an ISO date (YYYY-MM-DD); "" when missing/invalid. */
export function formatImportDate(iso?: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-UG", { month: "short", year: "numeric" });
}
