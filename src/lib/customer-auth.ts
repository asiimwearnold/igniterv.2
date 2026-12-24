import { cookies } from "next/headers";
import {
  CUSTOMER_SESSION_MS,
  createCustomerSessionToken,
  getCustomerIdFromToken,
  verifySessionToken,
} from "./session-token";
import { getCustomerById } from "./customers-store";
import type { Customer } from "./types";

export const CUSTOMER_COOKIE = "igniterv_customer_session";
const MAX_AGE = 60 * 60 * 24 * 30;

export async function setCustomerSessionCookie(customerId: string) {
  const cookieStore = await cookies();
  cookieStore.set(CUSTOMER_COOKIE, await createCustomerSessionToken(customerId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: MAX_AGE,
    path: "/",
  });
}

export async function clearCustomerSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(CUSTOMER_COOKIE);
}

/** Resolve the signed-in customer id from the session cookie (no DB read). */
export async function getCustomerSessionId(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(CUSTOMER_COOKIE)?.value;
  if (!(await verifySessionToken(token, CUSTOMER_SESSION_MS))) return null;
  return getCustomerIdFromToken(token);
}

export async function getSessionCustomer(): Promise<Customer | null> {
  const id = await getCustomerSessionId();
  if (!id) return null;
  return getCustomerById(id);
}

export async function requireCustomer(): Promise<Customer> {
  const customer = await getSessionCustomer();
  if (!customer) throw new Error("Unauthorized");
  return customer;
}
