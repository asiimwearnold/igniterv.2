import { readJson, writeJson } from "./json-db";
import type { InspectionReport, SellRequest, SellRequestStatus } from "./types";

const FILE = "sell-requests.json";

type SellRequestsFile = { sellRequests: SellRequest[] };
const empty = (): SellRequestsFile => ({ sellRequests: [] });

async function ensureSellRequests(): Promise<SellRequestsFile> {
  const data = await readJson(FILE, empty);
  return { sellRequests: data.sellRequests ?? [] };
}

async function writeSellRequests(data: SellRequestsFile) {
  await writeJson(FILE, data);
}

export async function getSellRequests(): Promise<SellRequest[]> {
  const data = await ensureSellRequests();
  return data.sellRequests.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function getSellRequestById(id: string): Promise<SellRequest | null> {
  const data = await ensureSellRequests();
  return data.sellRequests.find((r) => r.id === id) ?? null;
}

export async function addSellRequest(
  input: Omit<
    SellRequest,
    "id" | "status" | "publishedId" | "createdAt" | "updatedAt"
  >,
): Promise<SellRequest> {
  const data = await ensureSellRequests();
  const stamp = new Date().toISOString();
  const entry: SellRequest = {
    ...input,
    id: crypto.randomUUID(),
    status: "pending",
    createdAt: stamp,
    updatedAt: stamp,
  };
  data.sellRequests.push(entry);
  await writeSellRequests(data);
  return entry;
}

/** Bulk create (single write) for Excel imports. */
export async function addSellRequests(
  inputs: Omit<
    SellRequest,
    "id" | "status" | "publishedId" | "createdAt" | "updatedAt"
  >[],
): Promise<SellRequest[]> {
  const data = await ensureSellRequests();
  const stamp = new Date().toISOString();
  const entries: SellRequest[] = inputs.map((input) => ({
    ...input,
    id: crypto.randomUUID(),
    status: "pending" as const,
    createdAt: stamp,
    updatedAt: stamp,
  }));
  data.sellRequests.push(...entries);
  await writeSellRequests(data);
  return entries;
}

export async function updateSellRequestStatus(
  id: string,
  status: SellRequestStatus,
  publishedId?: string,
  inspection?: InspectionReport,
  reviewNote?: string,
): Promise<SellRequest | null> {
  const data = await ensureSellRequests();
  const index = data.sellRequests.findIndex((r) => r.id === id);
  if (index === -1) return null;
  data.sellRequests[index] = {
    ...data.sellRequests[index],
    status,
    publishedId: publishedId ?? data.sellRequests[index].publishedId,
    inspection: inspection ?? data.sellRequests[index].inspection,
    reviewNote: reviewNote ?? data.sellRequests[index].reviewNote,
    updatedAt: new Date().toISOString(),
  };
  await writeSellRequests(data);
  return data.sellRequests[index];
}

export async function deleteSellRequest(id: string): Promise<boolean> {
  const data = await ensureSellRequests();
  const len = data.sellRequests.length;
  data.sellRequests = data.sellRequests.filter((r) => r.id !== id);
  if (data.sellRequests.length === len) return false;
  await writeSellRequests(data);
  return true;
}

/** Edit the mutable commercial fields of a request (reseller portal). */
export async function updateSellRequestDetails(
  id: string,
  patch: Partial<Pick<SellRequest, "priceValue" | "price" | "stock" | "description">>,
): Promise<SellRequest | null> {
  const data = await ensureSellRequests();
  const index = data.sellRequests.findIndex((r) => r.id === id);
  if (index === -1) return null;
  data.sellRequests[index] = {
    ...data.sellRequests[index],
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  await writeSellRequests(data);
  return data.sellRequests[index];
}
