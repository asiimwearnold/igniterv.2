export type CarCategory = "all" | "suv" | "sedan" | "truck" | "budget";

export type Car = {
  id: string;
  emoji: string;
  name: string;
  subtitle: string;
  price: string;
  specs: string[];
  condition: "new" | "used";
  category: Exclude<CarCategory, "all">;
  priceValue: number;
};

export const carFilters: { label: string; value: CarCategory }[] = [
  { label: "All", value: "all" },
  { label: "SUVs", value: "suv" },
  { label: "Sedans", value: "sedan" },
  { label: "Trucks", value: "truck" },
  { label: "Under UGX 30M", value: "budget" },
];

export const cars: Car[] = [
  {
    id: "rav4",
    emoji: "🚙",
    name: "Toyota RAV4",
    subtitle: "2024 · Petrol · Automatic",
    price: "UGX 85,000,000",
    specs: ["2.5L", "5 Seats", "AWD"],
    condition: "new",
    category: "suv",
    priceValue: 85_000_000,
  },
  {
    id: "premio",
    emoji: "🚗",
    name: "Toyota Premio",
    subtitle: "2019 · Petrol · Automatic",
    price: "UGX 28,500,000",
    specs: ["1.8L", "5 Seats", "2WD"],
    condition: "used",
    category: "sedan",
    priceValue: 28_500_000,
  },
  {
    id: "hilux",
    emoji: "🛻",
    name: "Toyota Hilux",
    subtitle: "2023 · Diesel · Manual",
    price: "UGX 110,000,000",
    specs: ["2.8L", "5 Seats", "4WD"],
    condition: "new",
    category: "truck",
    priceValue: 110_000_000,
  },
  {
    id: "forester",
    emoji: "🚙",
    name: "Subaru Forester",
    subtitle: "2020 · Petrol · Auto CVT",
    price: "UGX 42,000,000",
    specs: ["2.0L", "5 Seats", "AWD"],
    condition: "used",
    category: "suv",
    priceValue: 42_000_000,
  },
];

export function filterCars(category: CarCategory): Car[] {
  if (category === "all") return cars;
  if (category === "budget") {
    return cars.filter((car) => car.priceValue < 30_000_000);
  }
  return cars.filter((car) => car.category === category);
}
