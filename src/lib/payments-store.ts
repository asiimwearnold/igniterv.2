import { readJson, updateJson } from "./json-db";
import type {
  Payment,
  PaymentEntityType,
  PaymentMethod,
  PaymentStatus,
} from "./types";

const FILE = "payments.json";

type PaymentsFile = { payments: Payment[] };
const empty = (): PaymentsFile => ({ payments: [] });

function makeRef(): string {
  const raw = crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
  return `PAY-${raw}`;
}

export async function listPayments(): Promise<Payment[]> {
  const data = await readJson(FILE, empty);
  return [...data.payments].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function getPaymentById(id: string): Promise<Payment | null> {
  const data = await readJson(FILE, empty);
  return data.payments.find((p) => p.id === id) ?? null;
}

export async function getPaymentsByCustomer(customerId: string): Promise<Payment[]> {
  const payments = await listPayments();
  return payments.filter((p) => p.customerId === customerId);
}

export async function getPaymentForEntity(
  entityType: PaymentEntityType,
  entityId: string,
): Promise<Payment | null> {
  const data = await readJson(FILE, empty);
  return (
    data.payments.find(
      (p) => p.entityType === entityType && p.entityId === entityId,
    ) ?? null
  );
}

export async function createPayment(input: {
  entityType: PaymentEntityType;
  entityId: string;
  customerId: string;
  customerName: string;
  amount: number;
  method: PaymentMethod;
  description?: string;
}): Promise<Payment> {
  const stamp = new Date().toISOString();
  const entry: Payment = {
    ...input,
    id: crypto.randomUUID(),
    ref: makeRef(),
    currency: "UGX",
    status: "pending",
    createdAt: stamp,
    updatedAt: stamp,
  };
  await updateJson(FILE, empty, (data) => ({
    payments: [...data.payments, entry],
  }));
  return entry;
}

export async function patchPayment(
  id: string,
  patch: Partial<
    Pick<
      Payment,
      | "method"
      | "status"
      | "providerRef"
      | "checkoutUrl"
      | "instructions"
      | "paidAt"
      | "refundedAt"
    >
  >,
): Promise<Payment | null> {
  let updated: Payment | null = null;
  await updateJson(FILE, empty, (data) => {
    const idx = data.payments.findIndex((p) => p.id === id);
    if (idx === -1) return data;
    updated = {
      ...data.payments[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    const payments = [...data.payments];
    payments[idx] = updated;
    return { payments };
  });
  return updated;
}

/** Strip provider-internal fields before sending a payment to its customer. */
export function toPublicPayment(payment: Payment): {
  id: string;
  ref: string;
  amount: number;
  currency: "UGX";
  status: PaymentStatus;
  method: PaymentMethod;
  instructions?: string;
  redirectUrl?: string;
  entityType: PaymentEntityType;
  entityId: string;
  paidAt?: string;
  createdAt: string;
} {
  // Only an open payment needs its checkout link / instructions; once settled
  // those are stale and are left out of API responses.
  const open =
    payment.status === "pending" ||
    payment.status === "failed" ||
    payment.status === "expired";
  return {
    id: payment.id,
    ref: payment.ref,
    amount: payment.amount,
    currency: payment.currency,
    status: payment.status,
    method: payment.method,
    ...(open ? { instructions: payment.instructions, redirectUrl: payment.checkoutUrl } : {}),
    entityType: payment.entityType,
    entityId: payment.entityId,
    paidAt: payment.paidAt,
    createdAt: payment.createdAt,
  };
}
