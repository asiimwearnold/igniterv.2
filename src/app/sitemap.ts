import type { MetadataRoute } from "next";
import { getCars } from "@/lib/cars-store";
import { getEquipment } from "@/lib/equipment-store";
import { getMechanics } from "@/lib/mechanics-store";
import { listingSlug, mechanicSlug } from "@/lib/slug";

const BASE = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(
  /\/$/,
  "",
);

/** Rebuild the sitemap in the background at most once an hour. */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [cars, equipment, mechanics] = await Promise.all([
    getCars(),
    getEquipment(),
    getMechanics(),
  ]);
  const now = new Date();
  const staticPaths = [
    "",
    "/marketplace",
    "/rent",
    "/equipment",
    "/mechanics",
    "/sell",
    "/partners",
    "/services",
    "/school",
    "/licenses",
    "/contact",
    "/privacy",
    "/terms",
  ];

  return [
    ...staticPaths.map((path) => ({
      url: `${BASE}${path}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: path === "" ? 1 : 0.7,
    })),
    ...cars.map((car) => ({
      url: `${BASE}/listings/${listingSlug(car.name, car.id)}`,
      lastModified: new Date(car.updatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...equipment.map((item) => ({
      url: `${BASE}/listings/${listingSlug(item.name, item.id)}`,
      lastModified: new Date(item.updatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...mechanics.map((mechanic) => ({
      url: `${BASE}/mechanics/${mechanicSlug(mechanic.name, mechanic.id)}`,
      lastModified: new Date(mechanic.updatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
