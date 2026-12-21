function getSecret() {
  return process.env.AUTH_SECRET ?? "dev-secret-change-in-production";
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

export async function verifySessionToken(
  token: string | undefined,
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
  return mismatch === 0;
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
