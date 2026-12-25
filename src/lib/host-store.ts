import { readJson, updateJson } from "./json-db";
import type {
  HostApplication,
  HostApplicationStatus,
  InspectionReport,
} from "./types";

const FILE = "host-applications.json";

type HostFile = { applications: HostApplication[] };
const empty = (): HostFile => ({ applications: [] });

export async function getHostApplications(): Promise<HostApplication[]> {
  const data = await readJson(FILE, empty);
  return [...data.applications].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function getHostApplicationById(
  id: string,
): Promise<HostApplication | null> {
  const data = await readJson(FILE, empty);
  return data.applications.find((a) => a.id === id) ?? null;
}

export async function addHostApplication(
  input: Omit<
    HostApplication,
    "id" | "status" | "publishedListingId" | "createdAt" | "updatedAt"
  >,
): Promise<HostApplication> {
  const stamp = new Date().toISOString();
  const entry: HostApplication = {
    ...input,
    id: crypto.randomUUID(),
    status: "pending",
    createdAt: stamp,
    updatedAt: stamp,
  };
  await updateJson(FILE, empty, (data) => ({
    applications: [...data.applications, entry],
  }));
  return entry;
}

/** Bulk create (single write) for Excel imports. */
export async function addHostApplications(
  inputs: Omit<
    HostApplication,
    "id" | "status" | "publishedListingId" | "createdAt" | "updatedAt"
  >[],
): Promise<HostApplication[]> {
  const stamp = new Date().toISOString();
  const entries: HostApplication[] = inputs.map((input) => ({
    ...input,
    id: crypto.randomUUID(),
    status: "pending" as const,
    createdAt: stamp,
    updatedAt: stamp,
  }));
  await updateJson(FILE, empty, (data) => ({
    applications: [...data.applications, ...entries],
  }));
  return entries;
}

export async function updateHostApplicationStatus(
  id: string,
  status: HostApplicationStatus,
  publishedListingId?: string,
  inspection?: InspectionReport,
  reviewNote?: string,
): Promise<HostApplication | null> {
  let updated: HostApplication | null = null;
  await updateJson(FILE, empty, (data) => {
    const idx = data.applications.findIndex((a) => a.id === id);
    if (idx === -1) return data;
    updated = {
      ...data.applications[idx],
      status,
      publishedListingId: publishedListingId ?? data.applications[idx].publishedListingId,
      inspection: inspection ?? data.applications[idx].inspection,
      reviewNote: reviewNote ?? data.applications[idx].reviewNote,
      updatedAt: new Date().toISOString(),
    };
    const applications = [...data.applications];
    applications[idx] = updated;
    return { applications };
  });
  return updated;
}

export async function deleteHostApplication(id: string): Promise<boolean> {
  let removed = false;
  await updateJson(FILE, empty, (data) => {
    const next = data.applications.filter((a) => a.id !== id);
    removed = next.length !== data.applications.length;
    return { applications: next };
  });
  return removed;
}
