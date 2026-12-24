import { readJson, updateJson } from "./json-db";
import type { Order, OrderStatus, PaymentStatus } from "./types";

const FILE = "orders.json";

type OrdersFile = { orders: Order[] };
const empty = (): OrdersFile => ({ orders: [] });

export async function getOrders(): Promise<Order[]> {
  const data = await readJson(FILE, empty);
  return [...data.orders].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function getOrderById(id: string): Promise<Order | null> {
  const data = await readJson(FILE, empty);
  return data.orders.find((o) => o.id === id) ?? null;
}

export async function getOrdersByCustomer(customerId: string): Promise<Order[]> {
  const orders = await getOrders();
  return orders.filter((o) => o.customerId === customerId);
}

export async function addOrder(
  input: Omit<Order, "id" | "status" | "createdAt" | "updatedAt">,
): Promise<Order> {
  const stamp = new Date().toISOString();
  const entry: Order = {
    ...input,
    id: crypto.randomUUID(),
    status: "requested",
    createdAt: stamp,
    updatedAt: stamp,
  };
  await updateJson(FILE, empty, (data) => ({ orders: [...data.orders, entry] }));
  return entry;
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus,
): Promise<Order | null> {
  let updated: Order | null = null;
  await updateJson(FILE, empty, (data) => {
    const idx = data.orders.findIndex((o) => o.id === id);
    if (idx === -1) return data;
    updated = {
      ...data.orders[idx],
      status,
      updatedAt: new Date().toISOString(),
    };
    const orders = [...data.orders];
    orders[idx] = updated;
    return { orders };
  });
  return updated;
}

/** Mirror the linked payment's status onto the order. */
export async function updateOrderPaymentStatus(
  id: string,
  paymentStatus: PaymentStatus,
): Promise<Order | null> {
  let updated: Order | null = null;
  await updateJson(FILE, empty, (data) => {
    const idx = data.orders.findIndex((o) => o.id === id);
    if (idx === -1) return data;
    updated = {
      ...data.orders[idx],
      paymentStatus,
      updatedAt: new Date().toISOString(),
    };
    const orders = [...data.orders];
    orders[idx] = updated;
    return { orders };
  });
  return updated;
}
