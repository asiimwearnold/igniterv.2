import { Pool } from "pg";

/**
 * Postgres backend for the JSON document store. Each JSON "file" is one row in
 * the `documents` table keyed by the store name (e.g. "customers.json"). The
 * app only reaches this module when DATABASE_URL is set (see `json-db.ts`), so
 * the local/CI filesystem path never loads `pg`.
 *
 * Reads are cheap single-row SELECTs. Writes use an upsert. Read-modify-writes
 * run inside a transaction with `SELECT … FOR UPDATE`, which serializes writers
 * to the same store across serverless instances — strictly safer than the old
 * in-process queue, which only worked on a single node.
 */
let pool: Pool | undefined;

export function getPool(): Pool {
  if (!pool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    pool = new Pool({
      connectionString: url,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      allowExitOnIdle: true,
    });
    pool.on("error", (err) => {
      // Idle client got disconnected (common on serverless). `pg` reconnects on
      // the next query; just log rather than crash the process.
      console.error("[pg] client error:", err.message);
    });
  }
  return pool;
}

const TABLE_SQL = `
CREATE TABLE IF NOT EXISTS documents (
  store_name text PRIMARY KEY,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);`;

let ensureTablePromise: Promise<void> | undefined;

async function ensureTable(): Promise<void> {
  if (!ensureTablePromise) {
    ensureTablePromise = getPool()
      .query(TABLE_SQL)
      .then(
        () => undefined,
        (err: unknown) => {
          // Allow a retry after a transient failure (e.g. a brief pooler outage).
          ensureTablePromise = undefined;
          throw err;
        },
      );
  }
  return ensureTablePromise;
}

export async function readDocument<T>(name: string, fallback: () => T): Promise<T> {
  await ensureTable();
  const res = await getPool().query(
    "SELECT data FROM documents WHERE store_name = $1",
    [name],
  );
  if (res.rowCount && res.rowCount > 0) return res.rows[0].data as T;
  const value = fallback();
  await writeDocument(name, value);
  return value;
}

export async function writeDocument(name: string, value: unknown): Promise<void> {
  await ensureTable();
  await getPool().query(
    `INSERT INTO documents (store_name, data, updated_at)
     VALUES ($1, $2::jsonb, now())
     ON CONFLICT (store_name)
     DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
    [name, JSON.stringify(value)],
  );
}

export async function updateDocument<T>(
  name: string,
  fallback: () => T,
  mutate: (data: T) => T | Promise<T>,
): Promise<T> {
  await ensureTable();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    // Ensure the row exists before locking it. The conflict clause makes this
    // race-free: concurrent first-writers both no-op, then serialize on the lock.
    await client.query(
      `INSERT INTO documents (store_name, data, updated_at)
       VALUES ($1, $2::jsonb, now())
       ON CONFLICT (store_name) DO NOTHING`,
      [name, JSON.stringify(fallback())],
    );
    const res = await client.query(
      "SELECT data FROM documents WHERE store_name = $1 FOR UPDATE",
      [name],
    );
    const data = res.rows[0].data as T;
    const updated = await mutate(data);
    await client.query(
      "UPDATE documents SET data = $2::jsonb, updated_at = now() WHERE store_name = $1",
      [name, JSON.stringify(updated)],
    );
    await client.query("COMMIT");
    return updated;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}
