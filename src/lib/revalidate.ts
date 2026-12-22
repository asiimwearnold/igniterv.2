import { revalidatePath } from "next/cache";

/**
 * Invalidate cached public pages/feeds after an admin changes listings so
 * ISR pages and cached API responses reflect the change immediately.
 */
export function revalidateListingCaches() {
  revalidatePath("/listings/[slug]", "page");
  revalidatePath("/");
  revalidatePath("/marketplace");
  revalidatePath("/rent");
  revalidatePath("/equipment");
  revalidatePath("/api/cars");
  revalidatePath("/api/equipment");
  revalidatePath("/api/reviews/summary");
  revalidatePath("/sitemap.xml");
}

/**
 * Invalidate cached partner directory + mechanics feed after a provider is
 * approved, updated, rejected or deleted.
 */
export function revalidateProviderCaches() {
  revalidatePath("/api/partners");
  revalidatePath("/api/mechanics");
  revalidatePath("/mechanics");
  revalidatePath("/mechanics/[slug]", "page");
  revalidatePath("/partners");
}
