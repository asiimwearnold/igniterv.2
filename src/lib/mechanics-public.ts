import type { Mechanic } from "./types";
import { getMechanicById, getMechanics } from "./mechanics-store";
import { getProviders, isDirectContactActive } from "./providers-store";

/** Public mechanic view: no phone number, plus a direct-contact flag. */
export type PublicMechanic = Omit<Mechanic, "phone"> & { directContact: boolean };

/** Published mechanic ids whose partner holds an active "Direct" plan. */
async function directContactSet(): Promise<Set<string>> {
  const providers = await getProviders();
  const set = new Set<string>();
  for (const p of providers) {
    if (
      p.kind === "mechanic" &&
      p.status === "approved" &&
      p.publishedId &&
      isDirectContactActive(p)
    ) {
      set.add(p.publishedId);
    }
  }
  return set;
}

function toPublic(m: Mechanic, direct: Set<string>): PublicMechanic {
  return {
    id: m.id,
    name: m.name,
    garage: m.garage,
    specialty: m.specialty,
    bio: m.bio,
    services: m.services,
    location: m.location,
    rating: m.rating,
    reviews: m.reviews,
    jobsDone: m.jobsDone,
    priceFrom: m.priceFrom,
    available: m.available,
    featured: m.featured,
    directContact: direct.has(m.id),
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  };
}

export async function getPublicMechanics(): Promise<PublicMechanic[]> {
  const [mechanics, direct] = await Promise.all([
    getMechanics(),
    directContactSet(),
  ]);
  return mechanics.map((m) => toPublic(m, direct));
}

export async function getPublicMechanicById(
  id: string,
): Promise<PublicMechanic | null> {
  const mechanic = await getMechanicById(id);
  if (!mechanic) return null;
  const direct = await directContactSet();
  return toPublic(mechanic, direct);
}
