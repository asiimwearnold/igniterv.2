import { promises as fs } from "fs";
import path from "path";

/**
 * JSON persistence with two interchangeable backends:
 *
 * - Filesystem (default; local dev + CI): `<project>/data/<name>`, root
 *   overridable with DATA_DIR.
 * - Postgres (production on serverless): one `documents` row per store, keyed
 *   by the file name. Selected automatically when DATABASE_URL is set. Writes
 *   serialize across instances via `SELECT … FOR UPDATE`.
 */
const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const USE_PG = Boolean(process.env.DATABASE_URL);

/** Per-file write queue keyed by filename so filesystem mutations serialize in-process. */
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

async function readFs<T>(name: string, fallback: () => T): Promise<T> {
  try {
    const raw = await fs.readFile(dataPath(name), "utf-8");
    return JSON.parse(raw) as T;
  } catch {
    const value = fallback();
    await writeAtomic(name, value);
    return value;
  }
}

export async function readJson<T>(name: string, fallback: () => T): Promise<T> {
  if (USE_PG) {
    const { readDocument } = await import("../db/pg-store");
    return readDocument<T>(name, fallback);
  }
  return readFs<T>(name, fallback);
}

export async function writeJson<T>(name: string, value: T): Promise<void> {
  if (USE_PG) {
    const { writeDocument } = await import("../db/pg-store");
    await writeDocument(name, value);
    return;
  }
  await writeAtomic(name, value);
}

/**
 * Serialized read-modify-write for one JSON file/store. On the filesystem this
 * queues per file in-process; on Postgres it runs in a transaction with a row
 * lock, so it also serializes across instances.
 */
export function updateJson<T>(
  name: string,
  fallback: () => T,
  mutate: (data: T) => T | Promise<T>,
): Promise<T> {
  if (USE_PG) {
    return import("../db/pg-store").then(({ updateDocument }) =>
      updateDocument(name, fallback, mutate),
    );
  }
  const previous = queues.get(name) ?? Promise.resolve();
  const next = previous
    .catch(() => undefined)
    .then(async () => {
      const data = await readFs<T>(name, fallback);
      const updated = await mutate(data);
      await writeAtomic(name, updated);
      return updated;
    });
  queues.set(name, next);
  return next;
}
