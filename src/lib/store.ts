import { promises as fs } from "fs";
import path from "path";
import type {
  LicenseApplication,
  LicenseStage,
  Store,
  Submission,
  SubmissionStatus,
} from "./types";
import { submissionTypeLabels } from "./types";
import { leadGroupFor, resolveAccountContext } from "./account-context";
import { notifyNewLead } from "./notifications";
import {
  audienceForSubmissionType,
  createStaffNotification,
  hrefForSubmissionType,
} from "./notifications-store";

const STORE_PATH = path.join(process.cwd(), "data", "store.json");

async function ensureStore(): Promise<Store> {
  try {
    const raw = await fs.readFile(STORE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as Store;
    return {
      submissions: parsed.submissions ?? [],
      licenseApplications: parsed.licenseApplications ?? [],
    };
  } catch {
    const empty: Store = { submissions: [], licenseApplications: [] };
    await fs.mkdir(path.dirname(STORE_PATH), { recursive: true });
    await fs.writeFile(STORE_PATH, JSON.stringify(empty, null, 2));
    return empty;
  }
}

async function writeStore(store: Store) {
  await fs.mkdir(path.dirname(STORE_PATH), { recursive: true });
  await fs.writeFile(STORE_PATH, JSON.stringify(store, null, 2));
}

export async function getSubmissions(): Promise<Submission[]> {
  const store = await ensureStore();
  return store.submissions.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function addSubmission(
  submission: Omit<Submission, "id" | "createdAt" | "status">,
): Promise<Submission> {
  const store = await ensureStore();
  const entry: Submission = {
    ...submission,
    id: crypto.randomUUID(),
    status: "new",
    createdAt: new Date().toISOString(),
  };
  store.submissions.push(entry);
  await writeStore(store);

  notifyNewLead(entry).catch((err) =>
    console.error("[notifications] Failed:", err),
  );

  // In-app notification for the queue that owns this ticket type.
  try {
    const meta = entry.metadata ?? {};
    await createStaffNotification({
      audience: audienceForSubmissionType(entry.type),
      title: `New ${submissionTypeLabels[entry.type]}`,
      body: `${entry.name}${entry.message ? ` — ${entry.message.slice(0, 140)}` : ""}`,
      href: hrefForSubmissionType(entry.type),
      entityType: entry.type,
      entityId:
        meta.orderId ??
        meta.sellRequestId ??
        meta.hostApplicationId ??
        meta.providerId ??
        meta.mechanicBookingId ??
        meta.bookingId ??
        entry.id,
    });
  } catch (err) {
    console.error("[notifications] Staff notification failed:", err);
  }

  return entry;
}

/**
 * Update the ticket tied to an entity (matched through `metadata[key]`).
 * Used by panel mutations to keep Leads in step with the real entity status.
 */
export async function updateSubmissionByMeta(
  key: string,
  value: string,
  patch: { status?: SubmissionStatus; note?: string },
): Promise<Submission | null> {
  const store = await ensureStore();
  const index = store.submissions.findIndex((s) => s.metadata?.[key] === value);
  if (index === -1) return null;
  const current = store.submissions[index];
  const updated: Submission = {
    ...current,
    status: patch.status ?? current.status,
    metadata: patch.note
      ? { ...(current.metadata ?? {}), lastNote: patch.note }
      : current.metadata,
  };
  store.submissions[index] = updated;
  await writeStore(store);
  return updated;
}

export async function updateSubmissionStatus(
  id: string,
  status: SubmissionStatus,
): Promise<Submission | null> {
  const store = await ensureStore();
  const index = store.submissions.findIndex((s) => s.id === id);
  if (index === -1) return null;
  store.submissions[index] = { ...store.submissions[index], status };
  await writeStore(store);
  return store.submissions[index];
}

export async function getLicenseApplications(): Promise<LicenseApplication[]> {
  const store = await ensureStore();
  return store.licenseApplications.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function addLicenseApplication(
  app: Omit<LicenseApplication, "id" | "stage" | "createdAt" | "updatedAt">,
): Promise<LicenseApplication> {
  const store = await ensureStore();
  const now = new Date().toISOString();
  const entry: LicenseApplication = {
    ...app,
    id: crypto.randomUUID(),
    stage: "submitted",
    createdAt: now,
    updatedAt: now,
  };
  store.licenseApplications.push(entry);
  await writeStore(store);

  await addSubmission({
    type: "license_help",
    role: "student",
    name: app.name,
    phone: app.phone,
    email: app.email,
    message: `License application (${app.licenseType}) — tracking ID ${entry.id.slice(0, 8)}`,
    metadata: { licenseId: entry.id, licenseType: app.licenseType },
    source: "website",
  });

  return entry;
}

export async function updateLicenseStage(
  id: string,
  stage: LicenseStage,
  notes?: string,
): Promise<LicenseApplication | null> {
  const store = await ensureStore();
  const index = store.licenseApplications.findIndex((a) => a.id === id);
  if (index === -1) return null;
  store.licenseApplications[index] = {
    ...store.licenseApplications[index],
    stage,
    notes: notes ?? store.licenseApplications[index].notes,
    updatedAt: new Date().toISOString(),
  };
  await writeStore(store);
  return store.licenseApplications[index];
}

export async function getDashboardStats() {
  const store = await ensureStore();
  const submissions = store.submissions;
  const licenses = store.licenseApplications;
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const thisWeek = submissions.filter(
    (s) => new Date(s.createdAt) >= weekAgo,
  );

  const accounts = await Promise.all(
    submissions.map((s) => resolveAccountContext(s).catch(() => undefined)),
  );
  const group = (i: number) => leadGroupFor(accounts[i], submissions[i].role);

  return {
    total: submissions.length,
    thisWeek: thisWeek.length,
    newLeads: submissions.filter((s) => s.status === "new").length,
    students: submissions.filter((_, i) => group(i) === "students").length,
    salesProspects: submissions.filter((_, i) => group(i) === "sales").length,
    fleetCorporate: submissions.filter((_, i) => group(i) === "fleet").length,
    licenseApplications: licenses.length,
    licensePending: licenses.filter((l) => l.stage !== "license_issued" && l.stage !== "rejected").length,
    byType: submissions.reduce<Record<string, number>>((acc, s) => {
      acc[s.type] = (acc[s.type] ?? 0) + 1;
      return acc;
    }, {}),
    byStatus: submissions.reduce<Record<string, number>>((acc, s) => {
      acc[s.status] = (acc[s.status] ?? 0) + 1;
      return acc;
    }, {}),
  };
}

export async function getAgentStats(agentId: string) {
  const store = await ensureStore();
  const mine = store.submissions.filter(
    (s) => !s.assignedAgentId || s.assignedAgentId === agentId,
  );
  const licenses = store.licenseApplications.filter(
    (l) => !l.assignedAgentId || l.assignedAgentId === agentId,
  );
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const accounts = await Promise.all(
    mine.map((s) => resolveAccountContext(s).catch(() => undefined)),
  );
  const group = (i: number) => leadGroupFor(accounts[i], mine[i].role);

  return {
    total: mine.length,
    thisWeek: mine.filter((s) => new Date(s.createdAt) >= weekAgo).length,
    newLeads: mine.filter((s) => s.status === "new").length,
    students: mine.filter((_, i) => group(i) === "students").length,
    salesProspects: mine.filter((_, i) => group(i) === "sales").length,
    fleetCorporate: mine.filter((_, i) => group(i) === "fleet").length,
    licenseApplications: licenses.length,
    licensePending: licenses.filter(
      (l) => l.stage !== "license_issued" && l.stage !== "rejected",
    ).length,
    byType: mine.reduce<Record<string, number>>((acc, s) => {
      acc[s.type] = (acc[s.type] ?? 0) + 1;
      return acc;
    }, {}),
    byStatus: mine.reduce<Record<string, number>>((acc, s) => {
      acc[s.status] = (acc[s.status] ?? 0) + 1;
      return acc;
    }, {}),
  };
}

export async function assignSubmission(
  id: string,
  agentId: string | null,
): Promise<Submission | null> {
  const store = await ensureStore();
  const index = store.submissions.findIndex((s) => s.id === id);
  if (index === -1) return null;
  store.submissions[index] = {
    ...store.submissions[index],
    assignedAgentId: agentId ?? undefined,
  };
  await writeStore(store);
  return store.submissions[index];
}
