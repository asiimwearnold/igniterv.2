import { cookies } from "next/headers";
import {
  PROVIDER_SESSION_MS,
  createProviderSessionToken,
  getProviderIdFromToken,
  verifySessionToken,
} from "./session-token";
import { getProviderById, type SafeProvider, toSafeProvider } from "./providers-store";

export const PROVIDER_COOKIE = "igniterv_partner_session";
const MAX_AGE = 60 * 60 * 24 * 30;

export async function setProviderSessionCookie(providerId: string) {
  const cookieStore = await cookies();
  cookieStore.set(PROVIDER_COOKIE, await createProviderSessionToken(providerId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: MAX_AGE,
    path: "/",
  });
}

export async function clearProviderSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(PROVIDER_COOKIE);
}

export async function getSessionProvider(): Promise<SafeProvider | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(PROVIDER_COOKIE)?.value;
  if (!(await verifySessionToken(token, PROVIDER_SESSION_MS))) return null;
  const id = getProviderIdFromToken(token);
  if (!id) return null;
  const provider = await getProviderById(id);
  return provider ? toSafeProvider(provider) : null;
}

export async function requireProvider(): Promise<SafeProvider> {
  const provider = await getSessionProvider();
  if (!provider) throw new Error("Unauthorized");
  return provider;
}
