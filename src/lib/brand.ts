/**
 * Car brands: the make of a car, for the home brand rail and the marketplace
 * make filter. Cars carry no brand field in the seed data, so the rule lives
 * here once: use `brand` when staff set it, otherwise the first word of the
 * name ("Toyota RAV4" -> "Toyota"). Two-word makes ("Land Rover") need the
 * explicit field.
 */
import type { CarRecord } from "./types";

/** Brands the rail lists first, in this order; any other make follows alphabetically. */
export const BRAND_ORDER = [
  "Toyota",
  "Subaru",
  "Nissan",
  "Mercedes-Benz",
  "Volkswagen",
  "Mazda",
  "Honda",
  "Mitsubishi",
  "Isuzu",
  "Suzuki",
  "BMW",
  "Audi",
  "Ford",
  "Hyundai",
  "Kia",
  "Lexus",
] as const;

/** The make of one car. Never empty: an unnamed make falls back to "Other". */
export function carBrand(car: Pick<CarRecord, "name" | "brand">): string {
  const explicit = car.brand?.trim();
  if (explicit) return explicit;
  const first = car.name.trim().split(/\s+/)[0]?.replace(/[^A-Za-z0-9-]/g, "") ?? "";
  if (!first) return "Other";
  return first.charAt(0).toUpperCase() + first.slice(1);
}

export type BrandGroup = {
  brand: string;
  /** Available cars of this brand: featured first, then newest. */
  cars: CarRecord[];
};

/**
 * Group the cars worth showing (available, not sold) by make. Preferred brands
 * come first in BRAND_ORDER, the rest alphabetically; a make with no cars never
 * appears.
 */
export function groupByBrand(cars: CarRecord[]): BrandGroup[] {
  const groups = new Map<string, CarRecord[]>();
  for (const car of cars) {
    if (car.available === false) continue;
    const brand = carBrand(car);
    const list = groups.get(brand);
    if (list) list.push(car);
    else groups.set(brand, [car]);
  }
  const rank = (brand: string) => {
    const i = (BRAND_ORDER as readonly string[]).indexOf(brand);
    return i < 0 ? BRAND_ORDER.length : i;
  };
  return [...groups.entries()]
    .map(([brand, list]) => ({
      brand,
      cars: [...list].sort(
        (a, b) =>
          Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
          (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""),
      ),
    }))
    .sort((a, b) => rank(a.brand) - rank(b.brand) || a.brand.localeCompare(b.brand));
}
