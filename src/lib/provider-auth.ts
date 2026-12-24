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

/** Resolve the signed-in provider id from the session cookie (no DB read). */
export async function getProviderSessionId(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(PROVIDER_COOKIE)?.value;
  if (!(await verifySessionToken(token, PROVIDER_SESSION_MS))) return null;
  return getProviderIdFromToken(token);
}

export async function getSessionProvider(): Promise<SafeProvider | null> {
  const id = await getProviderSessionId();
  if (!id) return null;
  const provider = await getProviderById(id);
  return provider ? toSafeProvider(provider) : null;
}

export async function requireProvider(): Promise<SafeProvider> {
  const provider = await getSessionProvider();
  if (!provider) throw new Error("Unauthorized");
  return provider;
}
