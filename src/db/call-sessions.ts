import { getPool } from "./pg-store";
import type {
  CallDescription,
  CallIceCandidate,
  CallSession,
  CallStatus,
} from "@/lib/calls-store";

// Must match the timeouts in `src/lib/calls-store.ts`.
const RING_TIMEOUT_MS = 90_000;
const MAX_AGE_MS = 2 * 60 * 60 * 1000;

const TABLE_SQL = `
CREATE TABLE IF NOT EXISTS call_sessions (
  id text PRIMARY KEY,
  booking_id text,
  submission_id text,
  caller jsonb NOT NULL,
  callee jsonb NOT NULL,
  status text NOT NULL,
  offer jsonb,
  answer jsonb,
  caller_ice jsonb NOT NULL DEFAULT '[]'::jsonb,
  callee_ice jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at bigint NOT NULL,
  accepted_at bigint,
  ended_at bigint,
  ended_by text
);`;

const INDEX_SQL = `
CREATE INDEX IF NOT EXISTS call_sessions_status_created_idx
  ON call_sessions (status, created_at);
CREATE INDEX IF NOT EXISTS call_sessions_submission_idx
  ON call_sessions (submission_id);`;

const MIGRATE_SQL = `
ALTER TABLE call_sessions ADD COLUMN IF NOT EXISTS submission_id text;`;

let ensureTablePromise: Promise<void> | undefined;

async function ensureTable(): Promise<void> {
  if (!ensureTablePromise) {
    ensureTablePromise = getPool()
      .query(TABLE_SQL)
      .then(() => getPool().query(MIGRATE_SQL))
      .then(() => getPool().query(INDEX_SQL))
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

function rowToSession(row: Record<string, unknown>): CallSession {
  return {
    id: row.id as string,
    bookingId: (row.booking_id as string | null) ?? undefined,
    submissionId: (row.submission_id as string | null) ?? undefined,
    caller: row.caller as CallSession["caller"],
    callee: row.callee as CallSession["callee"],
    status: row.status as CallStatus,
    offer: (row.offer as CallDescription | null) ?? undefined,
    answer: (row.answer as CallDescription | null) ?? undefined,
    callerIce: (row.caller_ice as CallIceCandidate[]) ?? [],
    calleeIce: (row.callee_ice as CallIceCandidate[]) ?? [],
    createdAt: Number(row.created_at),
    acceptedAt: row.accepted_at != null ? Number(row.accepted_at) : undefined,
    endedAt: row.ended_at != null ? Number(row.ended_at) : undefined,
    endedBy: (row.ended_by as CallSession["endedBy"]) ?? undefined,
  };
}

export async function insertCallSession(s: CallSession): Promise<void> {
  await ensureTable();
  await getPool().query(
    `INSERT INTO call_sessions
       (id, booking_id, submission_id, caller, callee, status, offer, answer, caller_ice, callee_ice, created_at, accepted_at, ended_at, ended_by)
     VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7::jsonb, $8::jsonb, $9::jsonb, $10::jsonb, $11, $12, $13, $14)`,
    [
      s.id,
      s.bookingId ?? null,
      s.submissionId ?? null,
      JSON.stringify(s.caller),
      JSON.stringify(s.callee),
      s.status,
      s.offer ? JSON.stringify(s.offer) : null,
      s.answer ? JSON.stringify(s.answer) : null,
      JSON.stringify(s.callerIce ?? []),
      JSON.stringify(s.calleeIce ?? []),
      s.createdAt,
      s.acceptedAt ?? null,
      s.endedAt ?? null,
      s.endedBy ?? null,
    ],
  );
}

export async function selectCallSession(id: string): Promise<CallSession | null> {
  await ensureTable();
  const res = await getPool().query("SELECT * FROM call_sessions WHERE id = $1", [id]);
  return res.rowCount ? rowToSession(res.rows[0]) : null;
}

export async function updateCallSession(
  id: string,
  patch: Partial<CallSession>,
): Promise<CallSession | null> {
  await ensureTable();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const res = await client.query("SELECT * FROM call_sessions WHERE id = $1 FOR UPDATE", [id]);
    if (!res.rowCount) {
      await client.query("ROLLBACK");
      return null;
    }
    const next: CallSession = { ...rowToSession(res.rows[0]), ...patch };
    await client.query(
      `UPDATE call_sessions SET
         booking_id = $2, submission_id = $3, caller = $4::jsonb, callee = $5::jsonb, status = $6,
         offer = $7::jsonb, answer = $8::jsonb, caller_ice = $9::jsonb, callee_ice = $10::jsonb,
         created_at = $11, accepted_at = $12, ended_at = $13, ended_by = $14
       WHERE id = $1`,
      [
        next.id,
        next.bookingId ?? null,
        next.submissionId ?? null,
        JSON.stringify(next.caller),
        JSON.stringify(next.callee),
        next.status,
        next.offer ? JSON.stringify(next.offer) : null,
        next.answer ? JSON.stringify(next.answer) : null,
        JSON.stringify(next.callerIce ?? []),
        JSON.stringify(next.calleeIce ?? []),
        next.createdAt,
        next.acceptedAt ?? null,
        next.endedAt ?? null,
        next.endedBy ?? null,
      ],
    );
    await client.query("COMMIT");
    return next;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/** Atomically append one ICE candidate (the signal route calls this, not updateCallSession). */
export async function appendIce(
  id: string,
  side: "caller" | "callee",
  candidate: CallIceCandidate,
): Promise<void> {
  await ensureTable();
  const col = side === "caller" ? "caller_ice" : "callee_ice";
  await getPool().query(
    `UPDATE call_sessions SET ${col} = ${col} || $2::jsonb WHERE id = $1`,
    [id, JSON.stringify([candidate])],
  );
}

export async function selectIncoming(
  parties: { role: string; id: string }[],
): Promise<CallSession | null> {
  await ensureTable();
  if (parties.length === 0) return null;
  const clauses = parties
    .map((_, i) => `(callee->>'role' = $${i * 2 + 1} AND callee->>'id' = $${i * 2 + 2})`)
    .join(" OR ");
  const params: string[] = [];
  for (const p of parties) params.push(p.role, p.id);
  const res = await getPool().query(
    `SELECT * FROM call_sessions WHERE status = 'ringing' AND (${clauses})
     ORDER BY created_at ASC LIMIT 1`,
    params,
  );
  return res.rowCount ? rowToSession(res.rows[0]) : null;
}

/** Expire stale ringing calls (→ missed) and delete ancient rows; returns the ones just missed. */
export async function pruneCalls(now: number): Promise<CallSession[]> {
  await ensureTable();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const missed = await client.query(
      `UPDATE call_sessions
       SET status = 'missed', ended_at = $1, ended_by = 'system'
       WHERE status = 'ringing' AND created_at < $2
       RETURNING *`,
      [now, now - RING_TIMEOUT_MS],
    );
    await client.query("DELETE FROM call_sessions WHERE created_at < $1", [now - MAX_AGE_MS]);
    await client.query("COMMIT");
    return missed.rows.map(rowToSession);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}
