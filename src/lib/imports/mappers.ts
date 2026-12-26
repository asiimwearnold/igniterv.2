import { formatUGX } from "@/lib/pricing";
import {
  buildInspection,
  evaluateInspection,
  inspectionGateError,
} from "@/lib/inspection-standard";
import {
  equipmentCategoryLabels,
  INSPECTION_CHECKLIST,
  type HostApplication,
  type ListingMode,
} from "@/lib/types";
import {
  carSchema,
  equipmentSchema,
  hostApplicationSchema,
  resellerListingSchema,
} from "@/lib/validation";
import { int, list, num, text, yesNo } from "./xlsx";

export const DEFAULT_CAR_IMAGE = "/uploads/seed/1502877338535-766e1452684a.jpg";
export const DEFAULT_EQUIPMENT_IMAGE = "/uploads/equipment/part-generic.svg";

export type Mapped<T> = { ok: true; data: T } | { ok: false; error: string };

function checkKey(label: string): string {
  return `check_${label.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
}

/** Reseller (partner) inventory row -> pending equipment SellRequest. */
export function rowToResellerListing(
  values: Record<string, string>,
): Mapped<ReturnType<typeof resellerListingSchema.parse>> {
  const data = {
    name: text(values, "name") ?? "",
    category: text(values, "category") ?? "",
    condition: (text(values, "condition") ?? "new") as "new" | "used",
    priceValue: num(values, "priceValue") ?? 0,
    stock: int(values, "stock"),
    brand: text(values, "brand"),
    partNumber: text(values, "partNumber"),
    vehicleType: text(values, "vehicleType"),
    vehicleMake: text(values, "vehicleMake"),
    vehicleModel: text(values, "vehicleModel"),
    yearFrom: int(values, "yearFrom"),
    yearTo: int(values, "yearTo"),
    importDate: text(values, "importDate"),
    countryOfOrigin: text(values, "countryOfOrigin"),
    warranty: text(values, "warranty"),
    description: text(values, "description"),
  };
  const parsed = resellerListingSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid row" };
  }
  return { ok: true, data: parsed.data };
}

/** Admin equipment store row -> live EquipmentRecord. */
export function rowToEquipment(
  values: Record<string, string>,
): Mapped<ReturnType<typeof equipmentSchema.parse>> {
  const category = (text(values, "category") ?? "exterior") as keyof typeof equipmentCategoryLabels;
  const priceValue = num(values, "priceValue") ?? 0;
  const condition = (text(values, "condition") ?? "new") as "new" | "used";
  const fitment = [text(values, "vehicleMake"), text(values, "vehicleModel")]
    .filter(Boolean)
    .join(" ");
  const data = {
    id: `eq-${crypto.randomUUID().slice(0, 8)}`,
    name: text(values, "name") ?? "",
    subtitle:
      [equipmentCategoryLabels[category], fitment ? `Fits ${fitment}` : undefined]
        .filter(Boolean)
        .join(" · ") || equipmentCategoryLabels[category],
    category,
    condition,
    brand: text(values, "brand"),
    partNumber: text(values, "partNumber"),
    vehicleType: text(values, "vehicleType"),
    vehicleMake: text(values, "vehicleMake"),
    vehicleModel: text(values, "vehicleModel"),
    yearFrom: int(values, "yearFrom"),
    yearTo: int(values, "yearTo"),
    importDate: text(values, "importDate"),
    countryOfOrigin: text(values, "countryOfOrigin"),
    warranty: text(values, "warranty"),
    fitmentNotes: text(values, "fitmentNotes"),
    price: formatUGX(priceValue),
    priceValue,
    specs: list(values, "specs").length
      ? list(values, "specs")
      : [condition === "new" ? "Brand New" : "Used"],
    imageUrl: text(values, "imageUrl") || DEFAULT_EQUIPMENT_IMAGE,
    description: text(values, "description"),
    highlights: list(values, "highlights"),
    stock: int(values, "stock") ?? 1,
    available: yesNo(values, "available") ?? true,
    featured: yesNo(values, "featured") ?? false,
  };
  const parsed = equipmentSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid row" };
  }
  return { ok: true, data: parsed.data };
}
/** Admin fleet car row -> CarRecord (with inspection gate). */
export function rowToCar(
  values: Record<string, string>,
): Mapped<ReturnType<typeof carSchema.parse>> {
  const priceValue = num(values, "priceValue") ?? 0;
  const listingMode = (text(values, "listingMode") ?? "sale") as ListingMode;
  const rentable = listingMode === "rent" || listingMode === "sale_and_rent";
  const category = (text(values, "category") ?? "suv") as "suv" | "sedan" | "truck";
  const year = int(values, "year");
  const available = yesNo(values, "available") ?? true;

  const data = {
    id: `car-${crypto.randomUUID().slice(0, 8)}`,
    name: text(values, "name") ?? "",
    subtitle: text(values, "subtitle") ?? [year, category].filter(Boolean).join(" · "),
    price: formatUGX(priceValue),
    priceValue,
    specs: list(values, "specs").length ? list(values, "specs") : [category],
    condition: (text(values, "condition") ?? "new") as "new" | "used",
    category,
    imageUrl: text(values, "imageUrl") || DEFAULT_CAR_IMAGE,
    year,
    color: text(values, "color"),
    mileage: text(values, "mileage"),
    videoUrl: text(values, "videoUrl"),
    description: text(values, "description"),
    highlights: list(values, "highlights"),
    listingMode,
    dailyRate: rentable ? num(values, "dailyRate") : undefined,
    weeklyRate: num(values, "weeklyRate"),
    rentalDeposit: num(values, "rentalDeposit"),
    includedKmPerDay: num(values, "includedKmPerDay"),
    excessKmRate: num(values, "excessKmRate"),
    lateHourRate: num(values, "lateHourRate"),
    available,
    featured: yesNo(values, "featured") ?? false,
  };

  if (available !== false) {
    const inspectedAt = text(values, "inspectedAt");
    if (!inspectedAt) {
      return { ok: false, error: "Inspected at (YYYY-MM-DD) is required when Available is Yes." };
    }
    const inspection = buildInspection({
      inspectedBy: text(values, "inspectedBy") ?? "Ignite RV workshop",
      inspectedAt,
      items: INSPECTION_CHECKLIST.map((label) => ({
        label,
        passed: yesNo(values, checkKey(label)) ?? false,
      })),
    });
    (data as { inspection?: unknown }).inspection = inspection;
  }

  const parsed = carSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid row" };
  }
  if (parsed.data.available !== false) {
    const evaluation = evaluateInspection(parsed.data.inspection);
    if (!evaluation.ok) {
      return { ok: false, error: inspectionGateError(evaluation) };
    }
  }
  return { ok: true, data: parsed.data };
}

/** Host fleet row -> pending HostApplication. */
export function rowToHost(
  values: Record<string, string>,
): Mapped<
  Omit<HostApplication, "id" | "status" | "publishedListingId" | "createdAt" | "updatedAt">
> {
  const data = {
    ownerName: text(values, "ownerName") ?? "",
    phone: text(values, "phone") ?? "",
    email: text(values, "email") ?? "",
    planId: text(values, "planId") ?? "",
    carName: text(values, "carName") ?? "",
    carYear: int(values, "carYear"),
    carCategory: (text(values, "carCategory") ?? "suv") as "suv" | "sedan" | "truck" | "bike",
    carCondition: (text(values, "carCondition") ?? "used") as "new" | "used",
    expectedDailyRate: num(values, "expectedDailyRate") ?? 0,
    hasInsurance: yesNo(values, "hasInsurance"),
    notes: text(values, "notes"),
  };
  const parsed = hostApplicationSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid row" };
  }
  return {
    ok: true,
    data: { ...parsed.data, carCondition: parsed.data.carCondition ?? "used" },
  };
}

