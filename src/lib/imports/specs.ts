/**
 * Import column specifications.
 *
 * This module is deliberately dependency-free (no imports) so it can be
 * imported both by the Next.js server (via the `@/` alias) and by the
 * `scripts/build-import-templates.mjs` Node script (via a relative `.ts`
 * import, which Node 24 type-strips at runtime). Do not add imports here.
 */

export type ImportColumnKind =
  | "text"
  | "int"
  | "number"
  | "bool"
  | "enum"
  | "date"
  | "list";

export type ImportColumn = {
  key: string;
  header: string;
  required?: boolean;
  kind: ImportColumnKind;
  enumValues?: string[];
  example?: string;
  help?: string;
};

export type ImportSpec = {
  id: string;
  title: string;
  readme: string[];
  columns: ImportColumn[];
};

const CONDITION = ["new", "used"];
const YES_NO = ["Yes", "No"];
const PASS_FAIL = ["Pass", "Fail"];

const EQUIPMENT_CATEGORIES = [
  "exterior",
  "lighting",
  "bumpers",
  "tyres",
  "wheel-caps",
  "engine-parts",
  "interior",
  "electronics",
  "tools",
  "car-care",
];

const CAR_CATEGORIES = ["suv", "sedan", "truck"];

const INSPECTION_CHECKS = [
  "Engine & oil",
  "Transmission",
  "Brakes & suspension",
  "Tyres & alignment",
  "Electrical & battery",
  "Body & paint",
  "Interior & AC",
  "Documents & history",
];
const equipmentColumns: ImportColumn[] = [
  { key: "name", header: "Item name", required: true, kind: "text", example: "Toyota RAV4 LED headlight (left)" },
  { key: "category", header: "Category", required: true, kind: "enum", enumValues: EQUIPMENT_CATEGORIES, example: "lighting" },
  { key: "condition", header: "Condition", required: true, kind: "enum", enumValues: CONDITION, example: "new" },
  { key: "priceValue", header: "Price (UGX)", required: true, kind: "number", example: "480000" },
  { key: "stock", header: "Stock", kind: "int", example: "5", help: "Leave blank to default to 1." },
  { key: "brand", header: "Brand", kind: "text", example: "Denso" },
  { key: "partNumber", header: "Part number", kind: "text", example: "81110-42A90" },
  { key: "vehicleType", header: "Vehicle type", kind: "enum", enumValues: ["SUV", "Sedan", "Pickup", "Universal"], example: "SUV" },
  { key: "vehicleMake", header: "Fits make", kind: "text", example: "Toyota" },
  { key: "vehicleModel", header: "Fits model", kind: "text", example: "RAV4" },
  { key: "yearFrom", header: "Year from", kind: "int", example: "2016" },
  { key: "yearTo", header: "Year to", kind: "int", example: "2021" },
  { key: "importDate", header: "Import date (YYYY-MM-DD)", kind: "date", example: "2026-11-01" },
  { key: "countryOfOrigin", header: "Country of origin", kind: "text", example: "Japan" },
  { key: "warranty", header: "Warranty", kind: "text", example: "6 months" },
  { key: "fitmentNotes", header: "Fitment notes", kind: "text", example: "Fits 2.5L petrol only" },
  { key: "specs", header: "Specs (comma separated)", kind: "list", example: "LED, Pair, 12V" },
  { key: "description", header: "Description", kind: "text", example: "Direct-fit LED headlight assembly." },
  { key: "highlights", header: "Highlights (| separated)", kind: "list", example: "Plug and play | 12-month warranty" },
];

const inventorySpec: ImportSpec = {
  id: "reseller-inventory",
  title: "Equipment inventory (parts and accessories)",
  readme: [
    "One part or accessory per row. Leave optional cells blank.",
    "Required columns: Item name, Category, Condition and Price (UGX).",
    "Enumerated columns have a dropdown; pick a value from the list.",
    "Dates use YYYY-MM-DD. Prices are whole UGX with no commas.",
    "Save and upload from your Listings tab. Every row is submitted for",
    "review; our team publishes approved parts to the store.",
  ],
  columns: equipmentColumns,
};

const equipmentStoreSpec: ImportSpec = {
  id: "equipment-store",
  title: "Equipment store import (publishes straight to the shop)",
  readme: [
    "Admin-only: rows here publish straight to the parts store (no review).",
    "One part or accessory per row; leave optional cells blank.",
    "Required columns: Item name, Category, Condition and Price (UGX).",
    "Use 'Available' = No to save a part as hidden or out of stock.",
  ],
  columns: [
    ...equipmentColumns,
    { key: "available", header: "Available", kind: "enum", enumValues: YES_NO, example: "Yes" },
    { key: "featured", header: "Featured", kind: "enum", enumValues: YES_NO, example: "No" },
  ],
};
const fleetCarColumns: ImportColumn[] = [
  { key: "name", header: "Name", required: true, kind: "text", example: "Toyota RAV4 2024" },
  { key: "subtitle", header: "Subtitle", kind: "text", example: "2024 · Petrol · Automatic" },
  { key: "condition", header: "Condition", required: true, kind: "enum", enumValues: CONDITION, example: "new" },
  { key: "category", header: "Category", required: true, kind: "enum", enumValues: CAR_CATEGORIES, example: "suv" },
  { key: "year", header: "Year", kind: "int", example: "2024" },
  { key: "specs", header: "Specs (comma separated)", required: true, kind: "list", example: "2.5L, AWD, Automatic, Petrol" },
  { key: "priceValue", header: "Price (UGX)", required: true, kind: "number", example: "85000000" },
  { key: "listingMode", header: "Listing mode", kind: "enum", enumValues: ["sale", "rent", "sale_and_rent"], example: "rent", help: "rent for the fleet, sale_and_rent for both." },
  { key: "dailyRate", header: "Daily rate (UGX)", kind: "number", example: "250000", help: "Required when open to rent." },
  { key: "weeklyRate", header: "Weekly rate (UGX)", kind: "number", example: "1500000" },
  { key: "rentalDeposit", header: "Rental deposit (UGX)", kind: "number", example: "500000" },
  { key: "includedKmPerDay", header: "Included km per day", kind: "number", example: "100" },
  { key: "excessKmRate", header: "Excess km rate (UGX)", kind: "number", example: "5000" },
  { key: "lateHourRate", header: "Late hour rate (UGX)", kind: "number", example: "25000" },
  { key: "imageUrl", header: "Image URL", kind: "text", example: "/uploads/seed/1502877338535-766e1452684a.jpg", help: "Leave blank for a default photo." },
  { key: "color", header: "Colour", kind: "text", example: "Pearl White" },
  { key: "mileage", header: "Mileage", kind: "text", example: "45,000 km" },
  { key: "videoUrl", header: "Video URL", kind: "text", example: "https://www.youtube.com/embed/VIDEO_ID" },
  { key: "description", header: "Description", kind: "text", example: "Full marketing description." },
  { key: "highlights", header: "Highlights (| separated)", kind: "list", example: "Full warranty | AWD" },
  { key: "available", header: "Available", kind: "enum", enumValues: YES_NO, example: "Yes", help: "Yes requires a passing inspection; No saves as a draft." },
  { key: "featured", header: "Featured", kind: "enum", enumValues: YES_NO, example: "No" },
  { key: "inspectedBy", header: "Inspected by", kind: "text", example: "Ignite RV workshop" },
  { key: "inspectedAt", header: "Inspected at (YYYY-MM-DD)", kind: "date", example: "2026-12-01" },
  ...INSPECTION_CHECKS.map(
    (label): ImportColumn => ({
      key: `check_${label.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
      header: `Check: ${label}`,
      kind: "enum",
      enumValues: PASS_FAIL,
      example: "Pass",
      help: "Blank counts as Fail. A car can only go live at 75+ with all critical checks passing.",
    }),
  ),
];

const fleetCarsSpec: ImportSpec = {
  id: "fleet-cars",
  title: "Ignite fleet cars",
  readme: [
    "Admin-only: one car per row. Required: Name, Condition, Category, Specs",
    "and Price (UGX).",
    "A car with 'Available' = Yes must pass the 8-point inspection: every",
    "critical check must be Pass, and at least 6 of 8 checks Pass. Save",
    "'Available' = No to import as a draft.",
  ],
  columns: fleetCarColumns,
};
const hostFleetColumns: ImportColumn[] = [
  { key: "ownerName", header: "Owner name", required: true, kind: "text", example: "Jane Mukasa" },
  { key: "phone", header: "Phone", required: true, kind: "text", example: "+256 7XX XXX XXX" },
  { key: "email", header: "Email", kind: "text", example: "owner@example.com" },
  { key: "planId", header: "Plan", required: true, kind: "enum", enumValues: ["kickoff", "steady", "fleet", "managed"], example: "fleet" },
  { key: "carName", header: "Car name", required: true, kind: "text", example: "Toyota RAV4 2021" },
  { key: "carYear", header: "Car year", kind: "int", example: "2021" },
  { key: "carCategory", header: "Car category", required: true, kind: "enum", enumValues: ["suv", "sedan", "truck", "bike"], example: "suv" },
  { key: "carCondition", header: "Car condition", kind: "enum", enumValues: CONDITION, example: "used" },
  { key: "expectedDailyRate", header: "Expected daily rate (UGX)", required: true, kind: "number", example: "180000" },
  { key: "hasInsurance", header: "Has insurance", kind: "enum", enumValues: YES_NO, example: "Yes" },
  { key: "notes", header: "Notes", kind: "text", example: "Owner available for handover on weekends." },
];

const hostFleetSpec: ImportSpec = {
  id: "host-fleet",
  title: "Host fleet (one car per row)",
  readme: [
    "Admin-only: one row per car. One owner with several cars repeats their",
    "details on each row. Each row becomes a pending host application.",
    "Required: Owner name, Phone, Plan, Car name, Car category and Expected",
    "daily rate (UGX).",
  ],
  columns: hostFleetColumns,
};

export const IMPORT_SPECS: ImportSpec[] = [
  inventorySpec,
  equipmentStoreSpec,
  fleetCarsSpec,
  hostFleetSpec,
];

export function specById(id: string): ImportSpec | undefined {
  return IMPORT_SPECS.find((s) => s.id === id);
}



