import { getCarById } from "./cars-store";
import { getEquipmentById } from "./equipment-store";
import {
  equipmentCategoryLabels,
  type CarCategory,
  type CarRecord,
  type EquipmentCategory,
  type EquipmentRecord,
  type InspectionReport,
  type ListingMode,
} from "./types";

export type ListingDetailData = {
  id: string;
  kind: "car" | "equipment";
  name: string;
  subtitle: string;
  description?: string;
  highlights?: string[];
  specs: string[];
  condition: "new" | "used";
  categoryLabel: string;
  category?: CarCategory;
  imageUrl: string;
  images: string[];
  price: string;
  priceValue: number;
  forSale: boolean;
  forRent: boolean;
  dailyRate?: number;
  weeklyRate?: number;
  rentalDeposit?: number;
  available: boolean;
  featured?: boolean;
  year?: number;
  color?: string;
  mileage?: string;
  stock?: number;
  listingMode: ListingMode;
  inspection?: InspectionReport;
  // Equipment fitment & import details
  brand?: string;
  partNumber?: string;
  vehicleType?: string;
  vehicleMake?: string;
  vehicleModel?: string;
  yearFrom?: number;
  yearTo?: number;
  importDate?: string;
  countryOfOrigin?: string;
  warranty?: string;
  fitmentNotes?: string;
};

const CAR_LABELS: Record<CarCategory, string> = {
  suv: "SUV",
  sedan: "Sedan",
  truck: "Truck",
  bike: "Bike",
};

function gallery(primary: string, extra?: string[]): string[] {
  const all = [primary, ...(extra ?? [])].filter(Boolean);
  return Array.from(new Set(all));
}

export function carToDetail(car: CarRecord): ListingDetailData {
  const mode: ListingMode = car.listingMode ?? "sale";
  const forRent =
    (mode === "rent" || mode === "sale_and_rent") &&
    Boolean(car.dailyRate && car.dailyRate > 0);
  return {
    id: car.id,
    kind: "car",
    name: car.name,
    subtitle: car.subtitle,
    description: car.description,
    highlights: car.highlights,
    specs: car.specs,
    condition: car.condition,
    categoryLabel: CAR_LABELS[car.category] ?? car.category,
    category: car.category,
    imageUrl: car.imageUrl,
    images: gallery(car.imageUrl, car.images),
    price: car.price,
    priceValue: car.priceValue,
    forSale: mode === "sale" || mode === "sale_and_rent",
    forRent,
    dailyRate: forRent ? car.dailyRate : undefined,
    weeklyRate: forRent ? car.weeklyRate : undefined,
    rentalDeposit: forRent ? car.rentalDeposit : undefined,
    available: car.available !== false,
    featured: car.featured,
    year: car.year,
    color: car.color,
    mileage: car.mileage,
    listingMode: mode,
    inspection: car.inspection,
  };
}

/** Equipment is a parts store: always for sale, never rented or inspected. */
export function equipmentToDetail(item: EquipmentRecord): ListingDetailData {
  return {
    id: item.id,
    kind: "equipment",
    name: item.name,
    subtitle: item.subtitle,
    description: item.description,
    highlights: item.highlights,
    specs: item.specs,
    condition: item.condition,
    categoryLabel:
      equipmentCategoryLabels[item.category as EquipmentCategory] ?? item.category,
    imageUrl: item.imageUrl,
    images: gallery(item.imageUrl, item.images),
    price: item.price,
    priceValue: item.priceValue,
    forSale: true,
    forRent: false,
    available: item.available !== false,
    featured: item.featured,
    stock: item.stock,
    listingMode: "sale",
    brand: item.brand,
    partNumber: item.partNumber,
    vehicleType: item.vehicleType,
    vehicleMake: item.vehicleMake,
    vehicleModel: item.vehicleModel,
    yearFrom: item.yearFrom,
    yearTo: item.yearTo,
    importDate: item.importDate,
    countryOfOrigin: item.countryOfOrigin,
    warranty: item.warranty,
    fitmentNotes: item.fitmentNotes,
  };
}

export async function getListingDetail(
  id: string,
): Promise<ListingDetailData | null> {
  const car = await getCarById(id);
  if (car) return carToDetail(car);
  const equipment = await getEquipmentById(id);
  if (equipment) return equipmentToDetail(equipment);
  return null;
}
