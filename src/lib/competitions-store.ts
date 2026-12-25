import { readJson, updateJson } from "./json-db";
import type { CompetitionEntry } from "@/data/badges";

const FILE = "competitions.json";

type CompetitionsFile = { entries: CompetitionEntry[] };
const empty = (): CompetitionsFile => ({ entries: [] });

export async function getEntries(): Promise<CompetitionEntry[]> {
  const data = await readJson(FILE, empty);
  return [...(data.entries ?? [])].sort((a, b) =>
    a.joinedAt < b.joinedAt ? 1 : -1,
  );
}

export async function getEntriesForCustomer(
  customerId: string,
): Promise<CompetitionEntry[]> {
  const entries = await getEntries();
  return entries.filter((e) => e.customerId === customerId);
}

/** Join a competition (idempotent — one entry per customer per competition). */
export async function joinCompetition(input: {
  competitionId: string;
  customerId?: string;
  name: string;
  phone: string;
}): Promise<CompetitionEntry> {
  const existing = (await getEntries()).find(
    (e) =>
      e.competitionId === input.competitionId && e.customerId === input.customerId,
  );
  if (existing) return existing;

  const entry: CompetitionEntry = {
    id: crypto.randomUUID(),
    competitionId: input.competitionId,
    customerId: input.customerId,
    name: input.name.trim(),
    phone: input.phone.trim(),
    joinedAt: new Date().toISOString(),
  };
  await updateJson(FILE, empty, (data) => ({
    entries: [...(data.entries ?? []), entry],
  }));
  return entry;
}
