/**
 * Card-copy helpers shared by the marketplace and home car cards. They collapse
 * metadata into one compact line and drop specs that repeat it, so cards stay
 * short and scannable instead of stacking many overlapping micro-labels.
 */

function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * Join non-empty parts with " · ". A part is dropped when its normalized text is
 * a substring of a later part (e.g. "Brand New" before "0 km (Brand New)").
 */
export function joinMeta(...parts: Array<string | undefined | null>): string {
  const cleaned = parts.map((p) => p?.trim()).filter((p): p is string => Boolean(p));
  const out: string[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    const n = norm(cleaned[i]);
    if (!n) continue;
    const coveredByLater = cleaned.slice(i + 1).some((p) => norm(p).includes(n));
    if (coveredByLater) continue;
    out.push(cleaned[i]);
  }
  return out.join(" · ");
}

/**
 * Keep at most `max` specs whose normalized text is not already part of the meta
 * line (so "Auto" is dropped when the meta says "Automatic", "Petrol" when it
 * says "Petrol").
 */
export function trimSpecs(specs: string[], meta: string, max = 3): string[] {
  const metaNorm = norm(meta);
  const result: string[] = [];
  for (const spec of specs) {
    if (result.length >= max) break;
    const s = spec.trim();
    if (!s) continue;
    if (metaNorm.includes(norm(s))) continue;
    result.push(s);
  }
  return result;
}
