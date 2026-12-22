import { getMechanicById, upsertMechanic } from "./mechanics-store";
import type { SafeProvider } from "./providers-store";
import { mechanicServiceTypes } from "./types";

export function mechanicIdForProvider(providerId: string) {
  return `mech-prov-${providerId.slice(0, 6)}`;
}

/**
 * Create or sync the public mechanics-directory record for an approved
 * mechanic partner. Preserves rating / reviews / jobsDone / featured flags from
 * the existing directory entry so profile edits never reset them.
 */
export async function syncProviderMechanic(
  provider: SafeProvider,
): Promise<string | null> {
  if (provider.kind !== "mechanic") return provider.publishedId ?? null;
  const id = provider.publishedId ?? mechanicIdForProvider(provider.id);
  const existing = await getMechanicById(id);
  const services = provider.services.filter((s) =>
    (mechanicServiceTypes as readonly string[]).includes(s),
  );
  const specialty =
    provider.description?.split(/[.\n]/)[0]?.trim().slice(0, 110) ||
    existing?.specialty ||
    services.slice(0, 2).join(" · ") ||
    "Verified partner garage";

  const bio = provider.description?.trim().slice(0, 600) || existing?.bio;

  await upsertMechanic({
    id,
    name: provider.contactName,
    garage: provider.businessName,
    specialty,
    ...(bio ? { bio } : {}),
    services: services.length
      ? services
      : (existing?.services ?? [mechanicServiceTypes[0]]),
    location: provider.location,
    rating: existing?.rating ?? 0,
    reviews: existing?.reviews ?? 0,
    jobsDone: existing?.jobsDone ?? 0,
    priceFrom: provider.priceFrom ?? existing?.priceFrom ?? 50000,
    phone: provider.phone,
    available: existing?.available ?? true,
    featured: existing?.featured ?? false,
  });
  return id;
}
