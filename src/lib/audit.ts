import { readJson, updateJson } from "./json-db";
import type { AuditEntry } from "./types";

const FILE = "audit.json";
const MAX_ENTRIES = 2000;

type AuditFile = { entries: AuditEntry[] };
const empty = (): AuditFile => ({ entries: [] });

/** Append an audit row for a dashboard mutation. Never throws into the caller. */
export async function logAudit(
  agent: { id: string; name: string } | null | undefined,
  action: string,
  entity: string,
  entityId: string,
  meta?: Record<string, string>,
): Promise<void> {
  try {
    const entry: AuditEntry = {
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      agentId: agent?.id ?? "system",
      agentName: agent?.name ?? "System",
      action,
      entity,
      entityId,
      meta,
    };
    await updateJson(FILE, empty, (data) => ({
      entries: [...data.entries, entry].slice(-MAX_ENTRIES),
    }));
  } catch (err) {
    console.error("[audit] Failed to write audit entry:", err);
  }
}

export async function getAuditEntries(limit = 200): Promise<AuditEntry[]> {
  const data = await readJson(FILE, empty);
  return [...data.entries].reverse().slice(0, limit);
}
