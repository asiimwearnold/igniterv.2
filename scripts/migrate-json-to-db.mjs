import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

/**
 * One-way migration of the legacy JSON files (data/*.json) into the Postgres
 * `documents` table used when DATABASE_URL is set. Idempotent: re-running
 * upserts every file. The store name is the file name (e.g. "customers.json"),
 * matching the `FILE` constants in `src/lib/*-store.ts`.
 *
 * Usage:
 *   node --env-file-if-exists=.env.local scripts/migrate-json-to-db.mjs
 */
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Point it at your Neon database first.");
  process.exit(1);
}

const { Client } = pg;
const dataDir = path.join(process.cwd(), "data");

const client = new Client({ connectionString: url });
await client.connect();

try {
  await client.query(`
    CREATE TABLE IF NOT EXISTS documents (
      store_name text PRIMARY KEY,
      data jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    );`);

  let files;
  try {
    files = (await readdir(dataDir)).filter((f) => f.endsWith(".json"));
  } catch {
    console.error(`No data directory found at ${dataDir} — nothing to migrate.`);
    process.exit(0);
  }

  let count = 0;
  for (const file of files) {
    const raw = await readFile(path.join(dataDir, file), "utf-8");
    const parsed = JSON.parse(raw);
    await client.query(
      `INSERT INTO documents (store_name, data, updated_at)
       VALUES ($1, $2::jsonb, now())
       ON CONFLICT (store_name)
       DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
      [file, JSON.stringify(parsed)],
    );
    count += 1;
    console.log(`migrated ${file}`);
  }
  console.log(`Done — ${count} store(s) migrated.`);
} finally {
  await client.end();
}
