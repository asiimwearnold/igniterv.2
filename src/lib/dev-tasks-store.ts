import { readJson, updateJson } from "./json-db";
import { V3_TASKS, type DevTaskSeed } from "@/data/v3-tasks";
import type { DevTask, DevTaskArea, DevTaskPhase, DevTaskPriority, DevTaskStatus } from "./dev-tasks";

const FILE = "dev-tasks.json";

type DevTasksFile = { seeded: boolean; tasks: DevTask[] };
const empty = (): DevTasksFile => ({ seeded: false, tasks: [] });

function fromSeed(seed: DevTaskSeed): DevTask {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title: seed.title,
    area: seed.area,
    phase: seed.phase,
    status: "backlog",
    priority: seed.priority,
    notes: seed.notes,
    createdAt: now,
    updatedAt: now,
  };
}

/** Populate the board from the v3.0 plan exactly once (first read). */
async function ensureSeeded(): Promise<void> {
  const data = await readJson(FILE, empty);
  if (data.seeded) return;
  await updateJson(FILE, empty, (d) =>
    d.seeded ? d : { seeded: true, tasks: V3_TASKS.map(fromSeed) },
  );
}

function sortTasks(tasks: DevTask[]): DevTask[] {
  const rank = { p0: 0, p1: 1, p2: 2 } as const;
  return [...tasks].sort(
    (a, b) => rank[a.priority] - rank[b.priority] || a.createdAt.localeCompare(b.createdAt),
  );
}

export async function listDevTasks(): Promise<DevTask[]> {
  await ensureSeeded();
  const data = await readJson(FILE, empty);
  return data.tasks;
}

export type DevBoardView = {
  tasks: DevTask[];
  cleared: DevTask[];
  counts: { open: number; in_progress: number; blocked: number; done: number };
};

/** Board state: non-done tasks plus the most recent 20 cleared (done) tasks. */
export async function getBoardView(): Promise<DevBoardView> {
  const all = await listDevTasks();
  const tasks = sortTasks(all.filter((t) => t.status !== "done"));
  const cleared = [...all]
    .filter((t) => t.status === "done")
    .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""))
    .slice(0, 20);
  const count = (s: DevTaskStatus) => all.filter((t) => t.status === s).length;
  return {
    tasks,
    cleared,
    counts: {
      open: count("backlog"),
      in_progress: count("in_progress"),
      blocked: count("blocked"),
      done: count("done"),
    },
  };
}

export async function createDevTask(input: {
  title: string;
  area?: DevTaskArea;
  phase?: DevTaskPhase;
  priority?: DevTaskPriority;
  owner?: string;
  notes?: string;
}): Promise<DevTask> {
  await ensureSeeded();
  const task = fromSeed({
    title: input.title,
    area: input.area ?? "devtools",
    phase: input.phase ?? "misc",
    priority: input.priority ?? "p2",
    notes: input.notes,
  });
  if (input.owner) task.owner = input.owner;
  await updateJson(FILE, empty, (d) => ({ ...d, tasks: [...d.tasks, task] }));
  return task;
}

export type DevTaskPatch = Partial<
  Pick<DevTask, "title" | "area" | "phase" | "status" | "priority" | "owner" | "notes">
>;

export async function patchDevTask(
  id: string,
  patch: DevTaskPatch,
  completedBy?: { id: string; name: string },
): Promise<DevTask | null> {
  await ensureSeeded();
  const now = new Date().toISOString();
  let found: DevTask | null = null;
  await updateJson(FILE, empty, (d) => {
    const tasks = d.tasks.map((t) => {
      if (t.id !== id) return t;
      const next: DevTask = { ...t, ...patch, updatedAt: now };
      if (patch.status === "done" && t.status !== "done") {
        next.completedAt = now;
        if (completedBy) next.completedBy = completedBy;
      } else if (patch.status && patch.status !== "done") {
        // Reopened from done (or moved between open states): clear completion.
        delete next.completedAt;
        delete next.completedBy;
      }
      found = next;
      return next;
    });
    return { ...d, tasks };
  });
  return found;
}

export async function completeDevTask(
  id: string,
  agent: { id: string; name: string },
): Promise<DevTask | null> {
  return patchDevTask(id, { status: "done" }, agent);
}

export async function reopenDevTask(id: string): Promise<DevTask | null> {
  return patchDevTask(id, { status: "backlog" });
}

export async function deleteDevTask(id: string): Promise<boolean> {
  await ensureSeeded();
  let removed = false;
  await updateJson(FILE, empty, (d) => {
    const tasks = d.tasks.filter((t) => t.id !== id);
    removed = tasks.length !== d.tasks.length;
    return { ...d, tasks };
  });
  return removed;
}

/** Re-seed from the v3.0 plan, replacing the current board. */
export async function resetFromPlan(): Promise<DevTask[]> {
  const tasks = V3_TASKS.map(fromSeed);
  await updateJson(FILE, empty, () => ({ seeded: true, tasks }));
  return tasks;
}
