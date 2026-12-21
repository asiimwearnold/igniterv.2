export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Canonical, human-readable listing slug: "toyota-rav4--rav4". */
export function listingSlug(name: string, id: string): string {
  const base = slugify(name) || "listing";
  return `${base}--${id}`;
}

export function listingHref(name: string, id: string): string {
  return `/listings/${listingSlug(name, id)}`;
}

/** Resolves both canonical slugs and raw listing IDs. */
export function parseListingSlug(slug: string): string {
  const decoded = decodeURIComponent(slug);
  const idx = decoded.lastIndexOf("--");
  return idx >= 0 ? decoded.slice(idx + 2) : decoded;
}
