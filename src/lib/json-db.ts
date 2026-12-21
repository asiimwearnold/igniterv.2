import { promises as fs } from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");

/** Per-file write queue keyed by filename so mutations serialize in-process. */
const queues = new Map<string, Promise<unknown>>();

export function dataPath(name: string) {
  return path.join(DATA_DIR, name);
}

async function writeAtomic(name: string, value: unknown) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const target = dataPath(name);
  const tmp = `${target}.${process.pid}.${Date.now()}.${Math.random()
    .toString(36)
    .slice(2)}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(value, null, 2));
  await fs.rename(tmp, target);
}

export async function readJson<T>(name: string, fallback: () => T): Promise<T> {
  try {
    const raw = await fs.readFile(dataPath(name), "utf-8");
    return JSON.parse(raw) as T;
  } catch {
    const value = fallback();
    await writeAtomic(name, value);
    return value;
  }
}

/**
 * Serialized read-modify-write for one JSON file. Prevents lost updates when
 * two requests mutate the same file concurrently (e.g. two booking requests).
 */
export function updateJson<T>(
  name: string,
  fallback: () => T,
  mutate: (data: T) => T | Promise<T>,
): Promise<T> {
  const previous = queues.get(name) ?? Promise.resolve();
  const next = previous
    .catch(() => undefined)
    .then(async () => {
      const data = await readJson(name, fallback);
      const updated = await mutate(data);
      await writeAtomic(name, updated);
      return updated;
    });
  queues.set(name, next);
  return next;
}

/** Atomic write for non-transactional single writes. */
export async function writeJson<T>(name: string, value: T): Promise<void> {
  await writeAtomic(name, value);
}
