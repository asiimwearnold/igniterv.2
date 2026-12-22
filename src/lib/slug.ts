export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Canonical, human-readable entity slug: "toyota-rav4--rav4". */
export function entitySlug(name: string, id: string, fallback = "item"): string {
  const base = slugify(name) || fallback;
  return `${base}--${id}`;
}

/** Resolves both canonical slugs and raw IDs ("name--id" → "id"). */
export function parseEntitySlug(slug: string): string {
  const decoded = decodeURIComponent(slug);
  const idx = decoded.lastIndexOf("--");
  return idx >= 0 ? decoded.slice(idx + 2) : decoded;
}

/** Canonical, human-readable listing slug: "toyota-rav4--rav4". */
export function listingSlug(name: string, id: string): string {
  return entitySlug(name, id, "listing");
}

export function listingHref(name: string, id: string): string {
  return `/listings/${listingSlug(name, id)}`;
}

/** Resolves both canonical slugs and raw listing IDs. */
export function parseListingSlug(slug: string): string {
  return parseEntitySlug(slug);
}

/** Canonical mechanic profile slug: "patrick-ssemakula--mech-ssemakula". */
export function mechanicSlug(name: string, id: string): string {
  return entitySlug(name, id, "mechanic");
}

export function mechanicHref(name: string, id: string): string {
  return `/mechanics/${mechanicSlug(name, id)}`;
}

/** Resolves both canonical slugs and raw mechanic IDs. */
export function parseMechanicSlug(slug: string): string {
  return parseEntitySlug(slug);
}
