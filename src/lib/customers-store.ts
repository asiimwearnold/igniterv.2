import bcrypt from "bcryptjs";
import { readJson, updateJson } from "./json-db";
import type { Customer, Purpose } from "./types";

const FILE = "customers.json";

type CustomersFile = { customers: Customer[] };
const empty = (): CustomersFile => ({ customers: [] });

export type PublicCustomer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  purposes: Purpose[];
  createdAt: string;
};

export function toPublicCustomer(c: Customer): PublicCustomer {
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    phone: c.phone,
    purposes: c.purposes ?? [],
    createdAt: c.createdAt,
  };
}

export async function getCustomerById(id: string): Promise<Customer | null> {
  const data = await readJson(FILE, empty);
  return data.customers.find((c) => c.id === id) ?? null;
}

export async function getCustomers(): Promise<Customer[]> {
  const data = await readJson(FILE, empty);
  return data.customers;
}

export async function getCustomerByEmail(email: string): Promise<Customer | null> {
  const data = await readJson(FILE, empty);
  const normalized = email.trim().toLowerCase();
  return data.customers.find((c) => c.email.toLowerCase() === normalized) ?? null;
}

export async function registerCustomer(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
  purposes?: Purpose[];
}): Promise<Customer> {
  const email = input.email.trim().toLowerCase();
  const now = new Date().toISOString();
  const passwordHash = await bcrypt.hash(input.password, 10);
  const purposes = input.purposes?.length
    ? [...new Set(input.purposes)]
    : undefined;
  let duplicate = false;
  let created: Customer | null = null;

  await updateJson(FILE, empty, (data) => {
    if (data.customers.some((c) => c.email.toLowerCase() === email)) {
      duplicate = true;
      return data;
    }
    created = {
      id: crypto.randomUUID(),
      name: input.name.trim(),
      email,
      phone: input.phone.trim(),
      passwordHash,
      purposes,
      createdAt: now,
      updatedAt: now,
    };
    return { customers: [...data.customers, created] };
  });

  if (duplicate || !created) {
    throw new Error("An account with that email already exists.");
  }
  return created;
}

export async function updateCustomerProfile(
  id: string,
  patch: { name?: string; phone?: string; purposes?: Purpose[] },
): Promise<Customer | null> {
  let updated: Customer | null = null;
  await updateJson(FILE, empty, (data) => {
    const idx = data.customers.findIndex((c) => c.id === id);
    if (idx === -1) return data;
    updated = {
      ...data.customers[idx],
      name: patch.name?.trim() || data.customers[idx].name,
      phone: patch.phone?.trim() || data.customers[idx].phone,
      purposes:
        patch.purposes !== undefined
          ? [...new Set(patch.purposes)]
          : data.customers[idx].purposes,
      updatedAt: new Date().toISOString(),
    };
    const customers = [...data.customers];
    customers[idx] = updated;
    return { customers };
  });
  return updated;
}

export async function changeCustomerPassword(
  id: string,
  currentPassword: string,
  newPassword: string,
): Promise<"ok" | "not_found" | "wrong_password"> {
  const customer = await getCustomerById(id);
  if (!customer) return "not_found";
  const ok = await bcrypt.compare(currentPassword, customer.passwordHash);
  if (!ok) return "wrong_password";
  const passwordHash = await bcrypt.hash(newPassword, 10);
  await updateJson(FILE, empty, (data) => {
    const idx = data.customers.findIndex((c) => c.id === id);
    if (idx === -1) return data;
    const customers = [...data.customers];
    customers[idx] = {
      ...customers[idx],
      passwordHash,
      updatedAt: new Date().toISOString(),
    };
    return { customers };
  });
  return "ok";
}

export async function verifyCustomerLogin(
  email: string,
  password: string,
): Promise<Customer | null> {
  const customer = await getCustomerByEmail(email);
  if (!customer) return null;
  const ok = await bcrypt.compare(password, customer.passwordHash);
  return ok ? customer : null;
}
