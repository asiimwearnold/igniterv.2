import bcrypt from "bcryptjs";
import { readJson, updateJson } from "./json-db";
import type {
  ProviderAccount,
  ProviderKind,
  ProviderStatus,
  ProviderSubscription,
} from "./types";

const FILE = "providers.json";

type ProvidersFile = { providers: ProviderAccount[] };
const empty = (): ProvidersFile => ({ providers: [] });

/** Provider record safe to send to the logged-in owner (no password hash). */
export type SafeProvider = Omit<ProviderAccount, "passwordHash">;

/** Public directory view — no contact details or account fields. */
export type PublicProvider = {
  id: string;
  kind: ProviderKind;
  businessName: string;
  contactName: string;
  location: string;
  description?: string;
  services: string[];
  priceFrom?: number;
  createdAt: string;
};

export function toSafeProvider(p: ProviderAccount): SafeProvider {
  const safe = { ...p } as Partial<ProviderAccount>;
  delete safe.passwordHash;
  return safe as SafeProvider;
}

export function toPublicProvider(p: ProviderAccount): PublicProvider {
  return {
    id: p.id,
    kind: p.kind,
    businessName: p.businessName,
    contactName: p.contactName,
    location: p.location,
    description: p.description,
    services: p.services,
    priceFrom: p.priceFrom,
    createdAt: p.createdAt,
  };
}

export async function getProviders(): Promise<ProviderAccount[]> {
  const data = await readJson(FILE, empty);
  return [...data.providers].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function getProviderById(id: string): Promise<ProviderAccount | null> {
  const data = await readJson(FILE, empty);
  return data.providers.find((p) => p.id === id) ?? null;
}

export async function getProviderByEmail(email: string): Promise<ProviderAccount | null> {
  const data = await readJson(FILE, empty);
  const normalized = email.trim().toLowerCase();
  return data.providers.find((p) => p.email.toLowerCase() === normalized) ?? null;
}

/** The partner account linked to a signed-in customer (reseller attribution). */
export async function getProviderByCustomerId(
  customerId: string,
): Promise<ProviderAccount | null> {
  const data = await readJson(FILE, empty);
  return data.providers.find((p) => p.customerId === customerId) ?? null;
}

export async function getApprovedProviders(): Promise<PublicProvider[]> {
  const providers = await getProviders();
  return providers
    .filter((p) => p.status === "approved")
    .map(toPublicProvider);
}

export async function registerProvider(input: {
  kind: ProviderKind;
  businessName: string;
  contactName: string;
  email: string;
  phone: string;
  location: string;
  description?: string;
  services: string[];
  priceFrom?: number;
  password: string;
  /** Signed-in customer creating this partner account (links the two). */
  customerId?: string;
}): Promise<ProviderAccount> {
  const email = input.email.trim().toLowerCase();
  const now = new Date().toISOString();
  const passwordHash = await bcrypt.hash(input.password, 10);
  let duplicate = false;
  let created: ProviderAccount | null = null;

  await updateJson(FILE, empty, (data) => {
    if (data.providers.some((p) => p.email.toLowerCase() === email)) {
      duplicate = true;
      return data;
    }
    created = {
      id: crypto.randomUUID(),
      kind: input.kind,
      businessName: input.businessName.trim(),
      contactName: input.contactName.trim(),
      email,
      phone: input.phone.trim(),
      location: input.location.trim(),
      description: input.description?.trim() || undefined,
      services: input.services,
      priceFrom: input.priceFrom,
      passwordHash,
      status: "pending",
      customerId: input.customerId,
      createdAt: now,
      updatedAt: now,
    };
    return { providers: [...data.providers, created] };
  });

  if (duplicate || !created) {
    throw new Error("An account with that email already exists.");
  }
  return created;
}

export async function verifyProviderLogin(
  email: string,
  password: string,
): Promise<ProviderAccount | null> {
  const provider = await getProviderByEmail(email);
  if (!provider) return null;
  const ok = await bcrypt.compare(password, provider.passwordHash);
  return ok ? provider : null;
}

export async function updateProviderProfile(
  id: string,
  input: {
    businessName: string;
    contactName: string;
    phone: string;
    location: string;
    description?: string;
    services: string[];
    priceFrom?: number;
    resubmit?: boolean;
  },
): Promise<SafeProvider | null> {
  let updated: ProviderAccount | null = null;
  await updateJson(FILE, empty, (data) => {
    const idx = data.providers.findIndex((p) => p.id === id);
    if (idx === -1) return data;
    const current = data.providers[idx];
    const resubmitting = Boolean(input.resubmit) && current.status === "rejected";
    updated = {
      ...current,
      businessName: input.businessName.trim(),
      contactName: input.contactName.trim(),
      phone: input.phone.trim(),
      location: input.location.trim(),
      description: input.description?.trim() || undefined,
      services: input.services,
      priceFrom: input.priceFrom,
      status: resubmitting ? "pending" : current.status,
      reviewNote: resubmitting ? undefined : current.reviewNote,
      reviewedAt: resubmitting ? undefined : current.reviewedAt,
      updatedAt: new Date().toISOString(),
    };
    const providers = [...data.providers];
    providers[idx] = updated;
    return { providers };
  });
  return updated ? toSafeProvider(updated) : null;
}

export async function updateProviderStatus(
  id: string,
  status: ProviderStatus,
  options: { publishedId?: string; reviewNote?: string } = {},
): Promise<SafeProvider | null> {
  let updated: ProviderAccount | null = null;
  await updateJson(FILE, empty, (data) => {
    const idx = data.providers.findIndex((p) => p.id === id);
    if (idx === -1) return data;
    const stamp = new Date().toISOString();
    updated = {
      ...data.providers[idx],
      status,
      publishedId: options.publishedId ?? data.providers[idx].publishedId,
      reviewNote: options.reviewNote ?? data.providers[idx].reviewNote,
      reviewedAt: stamp,
      updatedAt: stamp,
    };
    const providers = [...data.providers];
    providers[idx] = updated;
    return { providers };
  });
  return updated ? toSafeProvider(updated) : null;
}

export async function deleteProvider(id: string): Promise<boolean> {
  let removed = false;
  await updateJson(FILE, empty, (data) => {
    const next = data.providers.filter((p) => p.id !== id);
    removed = next.length !== data.providers.length;
    return { providers: next };
  });
  return removed;
}

/** Whether a provider currently holds an active "Direct" subscription. */
export function isDirectContactActive(
  provider: Pick<ProviderAccount, "subscription">,
): boolean {
  const s = provider.subscription;
  if (!s || s.status !== "active") return false;
  if (!s.currentPeriodEnd) return true;
  return new Date(s.currentPeriodEnd).getTime() > Date.now();
}

/** Set or clear a provider's subscription (admin/ops). */
export async function setProviderSubscription(
  id: string,
  subscription: ProviderSubscription | undefined,
): Promise<SafeProvider | null> {
  let updated: ProviderAccount | null = null;
  await updateJson(FILE, empty, (data) => {
    const idx = data.providers.findIndex((p) => p.id === id);
    if (idx === -1) return data;
    updated = {
      ...data.providers[idx],
      subscription,
      updatedAt: new Date().toISOString(),
    };
    const providers = [...data.providers];
    providers[idx] = updated;
    return { providers };
  });
  return updated ? toSafeProvider(updated) : null;
}

