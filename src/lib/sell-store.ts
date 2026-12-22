import { promises as fs } from "fs";
import path from "path";
import type { InspectionReport, SellRequest, SellRequestStatus } from "./types";

const SELL_PATH = path.join(process.cwd(), "data", "sell-requests.json");

type SellRequestsFile = { sellRequests: SellRequest[] };

async function ensureSellRequests(): Promise<SellRequestsFile> {
  try {
    const raw = await fs.readFile(SELL_PATH, "utf-8");
    const parsed = JSON.parse(raw) as SellRequestsFile;
    return { sellRequests: parsed.sellRequests ?? [] };
  } catch {
    const empty: SellRequestsFile = { sellRequests: [] };
    await fs.mkdir(path.dirname(SELL_PATH), { recursive: true });
    await fs.writeFile(SELL_PATH, JSON.stringify(empty, null, 2));
    return empty;
  }
}

async function writeSellRequests(data: SellRequestsFile) {
  await fs.mkdir(path.dirname(SELL_PATH), { recursive: true });
  await fs.writeFile(SELL_PATH, JSON.stringify(data, null, 2));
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
