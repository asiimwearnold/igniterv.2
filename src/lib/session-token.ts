/** Session lifetimes — must match the cookie max-age in each auth module. */
export const AGENT_SESSION_MS = 7 * 24 * 60 * 60 * 1000;
export const CUSTOMER_SESSION_MS = 30 * 24 * 60 * 60 * 1000;
export const PROVIDER_SESSION_MS = 30 * 24 * 60 * 60 * 1000;

const DEV_SECRET = "dev-secret-change-in-production";

function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    // Never sign production sessions with the shipped development default.
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET must be set in production");
    }
    return DEV_SECRET;
  }
  if (process.env.NODE_ENV === "production" && secret === DEV_SECRET) {
    throw new Error("AUTH_SECRET must not be the development default in production");
  }
  return secret;
}

function toHex(buffer: ArrayBuffer) {
  return [...new Uint8Array(buffer)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function hmacHex(payload: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return toHex(sig);
}

export async function createSessionToken(agentId: string) {
  const payload = `agent|${agentId}|${Date.now()}`;
  const sig = await hmacHex(payload);
  return `${payload}.${sig}`;
}

/**
 * Verify the HMAC signature AND the issue time: a token older than `maxAgeMs`
 * is rejected server-side even if the cookie has not been cleared yet.
 */
export async function verifySessionToken(
  token: string | undefined,
  maxAgeMs: number = CUSTOMER_SESSION_MS,
): Promise<boolean> {
  if (!token) return false;
  const dot = token.lastIndexOf(".");
  if (dot === -1) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = await hmacHex(payload);
  if (sig.length !== expected.length) return false;
  let mismatch = 0;
  for (let i = 0; i < sig.length; i++) {
    mismatch |= sig.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  if (mismatch !== 0) return false;

  // Payload format: "<realm>|<id>|<issuedAtMs>"
  const issuedAt = Number(payload.split("|").at(-1));
  if (!Number.isFinite(issuedAt)) return false;
  const age = Date.now() - issuedAt;
  // Allow a minute of clock skew, never accept future-dated or expired tokens.
  return age >= -60_000 && age <= maxAgeMs;
}

export function getAgentIdFromToken(token: string | undefined): string | null {
  if (!token) return null;
  const dot = token.lastIndexOf(".");
  if (dot === -1) return null;
  const parts = token.slice(0, dot).split("|");
  if (parts[0] !== "agent" || !parts[1]) return null;
  return parts[1];
}

export async function createCustomerSessionToken(customerId: string) {
  const payload = `customer|${customerId}|${Date.now()}`;
  const sig = await hmacHex(payload);
  return `${payload}.${sig}`;
}

export function getCustomerIdFromToken(token: string | undefined): string | null {
  if (!token) return null;
  const dot = token.lastIndexOf(".");
  if (dot === -1) return null;
  const parts = token.slice(0, dot).split("|");
  if (parts[0] !== "customer" || !parts[1]) return null;
  return parts[1];
}

export async function createProviderSessionToken(providerId: string) {
  const payload = `provider|${providerId}|${Date.now()}`;
  const sig = await hmacHex(payload);
  return `${payload}.${sig}`;
}

export function getProviderIdFromToken(token: string | undefined): string | null {
  if (!token) return null;
  const dot = token.lastIndexOf(".");
  if (dot === -1) return null;
  const parts = token.slice(0, dot).split("|");
  if (parts[0] !== "provider" || !parts[1]) return null;
  return parts[1];
}
