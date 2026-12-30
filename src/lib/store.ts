import { readJson, writeJson } from "./json-db";
import type {
  LeadActivity,
  LicenseApplication,
  LicenseStage,
  Store,
  Submission,
  SubmissionStatus,
} from "./types";
import { submissionTypeLabels } from "./types";
import { leadGroupFor, loadAccountContexts } from "./account-context";
import { notifyNewLead } from "./notifications";
import {
  audienceForSubmissionType,
  createStaffNotification,
  hrefForSubmissionType,
} from "./notifications-store";

const FILE = "store.json";

const emptyStore = (): Store => ({ submissions: [], licenseApplications: [] });

async function ensureStore(): Promise<Store> {
  const data = await readJson(FILE, emptyStore);
  return {
    submissions: data.submissions ?? [],
    licenseApplications: data.licenseApplications ?? [],
  };
}

async function writeStore(store: Store) {
  await writeJson(FILE, store);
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
      body: `${entry.name}${entry.message ? `: ${entry.message.slice(0, 140)}` : ""}`,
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
  agent?: { id: string; name: string },
): Promise<Submission | null> {
  const store = await ensureStore();
  const index = store.submissions.findIndex((s) => s.id === id);
  if (index === -1) return null;
  const current = store.submissions[index];
  const activities = [...(current.activities ?? [])];
  if (agent && current.status !== status) {
    activities.push({
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      kind: "status",
      byAgentId: agent.id,
      byAgentName: agent.name,
      from: current.status,
      to: status,
    });
  }
  store.submissions[index] = { ...current, status, activities };
  await writeStore(store);
  return store.submissions[index];
}

/** Stamp a ticket as escalated so the SLA sweep never notifies about it twice. */
export async function markSubmissionEscalated(
  id: string,
  at: string,
): Promise<Submission | null> {
  const store = await ensureStore();
  const index = store.submissions.findIndex((s) => s.id === id);
  if (index === -1) return null;
  store.submissions[index] = { ...store.submissions[index], slaEscalatedAt: at };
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
    customerId: app.customerId,
    name: app.name,
    phone: app.phone,
    email: app.email,
    message: `License application (${app.licenseType}): tracking ID ${entry.id.slice(0, 8)}`,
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

  const resolveAccount = await loadAccountContexts();
  const accounts = submissions.map((s) => resolveAccount(s));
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

  const resolveAccount = await loadAccountContexts();
  const accounts = mine.map((s) => resolveAccount(s));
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
  agent?: { id: string; name: string },
): Promise<Submission | null> {
  const store = await ensureStore();
  const index = store.submissions.findIndex((s) => s.id === id);
  if (index === -1) return null;
  const current = store.submissions[index];
  const activities = [...(current.activities ?? [])];
  if (agent) {
    activities.push({
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      kind: agentId ? "assigned" : "unassigned",
      byAgentId: agent.id,
      byAgentName: agent.name,
      to: agentId ?? undefined,
    });
  }
  store.submissions[index] = {
    ...current,
    assignedAgentId: agentId ?? undefined,
    assignedAt: agentId ? new Date().toISOString() : current.assignedAt,
    activities,
  };
  await writeStore(store);
  return store.submissions[index];
}

export async function getSubmissionById(id: string): Promise<Submission | null> {
  const store = await ensureStore();
  return store.submissions.find((s) => s.id === id) ?? null;
}

function makeActivity(partial: Omit<LeadActivity, "id" | "at">): LeadActivity {
  return { id: crypto.randomUUID(), at: new Date().toISOString(), ...partial };
}

/**
 * Stamp a lead as contacted by an in-app call. The call itself is recorded in
 * the call log (via `submissionId`), so no activity is appended here.
 */
export async function recordLeadCall(
  id: string,
  agent: { id: string; name: string },
): Promise<Submission | null> {
  const store = await ensureStore();
  const index = store.submissions.findIndex((s) => s.id === id);
  if (index === -1) return null;
  const current = store.submissions[index];
  store.submissions[index] = {
    ...current,
    lastContactedAt: new Date().toISOString(),
    lastContactedBy: agent.id,
    callCount: (current.callCount ?? 0) + 1,
    status: current.status === "new" ? "contacted" : current.status,
  };
  await writeStore(store);
  return store.submissions[index];
}

export async function addLeadNote(
  id: string,
  agent: { id: string; name: string },
  note: string,
): Promise<Submission | null> {
  const store = await ensureStore();
  const index = store.submissions.findIndex((s) => s.id === id);
  if (index === -1) return null;
  const current = store.submissions[index];
  store.submissions[index] = {
    ...current,
    activities: [
      ...(current.activities ?? []),
      makeActivity({ kind: "note", byAgentId: agent.id, byAgentName: agent.name, note }),
    ],
  };
  await writeStore(store);
  return store.submissions[index];
}

export async function setLeadFollowUp(
  id: string,
  agent: { id: string; name: string },
  date: string,
): Promise<Submission | null> {
  const store = await ensureStore();
  const index = store.submissions.findIndex((s) => s.id === id);
  if (index === -1) return null;
  const current = store.submissions[index];
  const followUpAt = date || undefined;
  store.submissions[index] = {
    ...current,
    followUpAt,
    activities: [
      ...(current.activities ?? []),
      makeActivity({ kind: "follow_up", byAgentId: agent.id, byAgentName: agent.name, followUpAt }),
    ],
  };
  await writeStore(store);
  return store.submissions[index];
}

/** Log an out-of-app call (e.g. a guest lead phoned from a desk phone). */
export async function logLeadCall(
  id: string,
  agent: { id: string; name: string },
  note?: string,
): Promise<Submission | null> {
  const store = await ensureStore();
  const index = store.submissions.findIndex((s) => s.id === id);
  if (index === -1) return null;
  const current = store.submissions[index];
  store.submissions[index] = {
    ...current,
    lastContactedAt: new Date().toISOString(),
    lastContactedBy: agent.id,
    callCount: (current.callCount ?? 0) + 1,
    status: current.status === "new" ? "contacted" : current.status,
    activities: [
      ...(current.activities ?? []),
      makeActivity({
        kind: "call",
        byAgentId: agent.id,
        byAgentName: agent.name,
        callStatus: "external",
        note,
      }),
    ],
  };
  await writeStore(store);
  return store.submissions[index];
}
