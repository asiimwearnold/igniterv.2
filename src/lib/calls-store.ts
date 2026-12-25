import { readJson, updateJson } from "./json-db";

export type CallParty = {
  role: "customer" | "provider" | "staff";
  id: string;
  name: string;
};

export type CallStatus =
  | "ringing"
  | "accepted"
  | "declined"
  | "ended"
  | "missed"
  | "failed";

export type CallIceCandidate = {
  candidate: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  usernameFragment?: string | null;
};

export type CallDescription = { type: "offer" | "answer"; sdp: string };

export type CallSession = {
  id: string;
  bookingId?: string;
  /** Lead (submission) this staff-initiated call is about — enables per-lead history. */
  submissionId?: string;
  caller: CallParty;
  callee: CallParty;
  status: CallStatus;
  offer?: CallDescription;
  answer?: CallDescription;
  callerIce: CallIceCandidate[];
  calleeIce: CallIceCandidate[];
  createdAt: number;
  acceptedAt?: number;
  endedAt?: number;
  endedBy?: "caller" | "callee" | "system";
};

export const RING_TIMEOUT_MS = 90_000;
export const MAX_AGE_MS = 2 * 60 * 60 * 1000;

const TERMINAL: CallStatus[] = ["declined", "ended", "missed", "failed"];

/** In-memory signaling sessions — local-dev fallback only (single instance). */
const sessions = new Map<string, CallSession>();

const CALLS_FILE = "calls.json";
type CallLogFile = { calls: CallLogEntry[] };
const emptyLog = (): CallLogFile => ({ calls: [] });

export type CallLogEntry = {
  id: string;
  bookingId?: string;
  submissionId?: string;
  caller: CallParty;
  callee: CallParty;
  status: CallStatus;
  createdAt: number;
  endedAt?: number;
  durationSec?: number;
};

export function sameParty(a: CallParty, b: CallParty): boolean {
  return a.role === b.role && a.id === b.id;
}

/** Expire stale ringing calls and drop ancient sessions (in-memory backend). */
function pruneMemory(now: number) {
  for (const [id, s] of sessions) {
    if (now - s.createdAt > MAX_AGE_MS) {
      sessions.delete(id);
    } else if (s.status === "ringing" && now - s.createdAt > RING_TIMEOUT_MS) {
      const missed: CallSession = { ...s, status: "missed", endedAt: now, endedBy: "system" };
      sessions.set(id, missed);
      void logCall(missed);
    }
  }
}

function isPg(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

/** Lazily load the Postgres signaling store (only reached when DATABASE_URL is set). */
function db() {
  return import("../db/call-sessions");
}

function logMissed(missed: CallSession[]) {
  for (const s of missed) void logCall(s);
}

export async function createCallSession(input: {
  caller: CallParty;
  callee: CallParty;
  bookingId?: string;
  submissionId?: string;
}): Promise<CallSession> {
  const session: CallSession = {
    id: crypto.randomUUID(),
    bookingId: input.bookingId,
    submissionId: input.submissionId,
    caller: input.caller,
    callee: input.callee,
    status: "ringing",
    callerIce: [],
    calleeIce: [],
    createdAt: Date.now(),
  };
  if (isPg()) {
    const m = await db();
    await m.insertCallSession(session);
  } else {
    pruneMemory(Date.now());
    sessions.set(session.id, session);
  }
  return session;
}

export async function getCallSession(id: string): Promise<CallSession | null> {
  if (isPg()) {
    const m = await db();
    logMissed(await m.pruneCalls(Date.now()));
    return m.selectCallSession(id);
  }
  pruneMemory(Date.now());
  return sessions.get(id) ?? null;
}

export async function patchCallSession(
  id: string,
  patch: Partial<CallSession>,
): Promise<CallSession | null> {
  if (isPg()) {
    const m = await db();
    const next = await m.updateCallSession(id, patch);
    if (next && patch.status && TERMINAL.includes(next.status)) void logCall(next);
    return next;
  }
  const current = sessions.get(id);
  if (!current) return null;
  const next: CallSession = { ...current, ...patch };
  sessions.set(id, next);
  if (TERMINAL.includes(next.status) && next.status !== current.status) {
    void logCall(next);
  }
  return next;
}

/** Append one ICE candidate atomically (the signal route uses this, not patch). */
export async function appendCallIce(
  id: string,
  side: "caller" | "callee",
  candidate: CallIceCandidate,
): Promise<void> {
  if (isPg()) {
    const m = await db();
    await m.appendIce(id, side, candidate);
    return;
  }
  const s = sessions.get(id);
  if (!s) return;
  if (side === "caller") s.callerIce = [...s.callerIce, candidate];
  else s.calleeIce = [...s.calleeIce, candidate];
}

/** First ringing call where any of `parties` is the callee (matched by role + id). */
export async function incomingFor(
  parties: Pick<CallParty, "role" | "id">[],
): Promise<CallSession | null> {
  if (isPg()) {
    const m = await db();
    logMissed(await m.pruneCalls(Date.now()));
    return m.selectIncoming(parties);
  }
  pruneMemory(Date.now());
  for (const s of sessions.values()) {
    if (
      s.status === "ringing" &&
      parties.some((p) => s.callee.role === p.role && s.callee.id === p.id)
    ) {
      return s;
    }
  }
  return null;
}

function logCall(s: CallSession): Promise<void> {
  return (async () => {
    try {
      const entry: CallLogEntry = {
        id: s.id,
        bookingId: s.bookingId,
        submissionId: s.submissionId,
        caller: s.caller,
        callee: s.callee,
        status: s.status,
        createdAt: s.createdAt,
        endedAt: s.endedAt,
        durationSec: s.acceptedAt && s.endedAt ? Math.round((s.endedAt - s.acceptedAt) / 1000) : undefined,
      };
      await updateJson(CALLS_FILE, emptyLog, (data) => {
        const calls = data.calls ?? [];
        const idx = calls.findIndex((c) => c.id === s.id);
        if (idx >= 0) calls[idx] = entry;
        else calls.push(entry);
        return { calls };
      });
    } catch {
      /* call log is best-effort */
    }
  })();
}

/** Completed/attempted call history, optionally scoped to a lead or to staff calls. */
export async function getCallLog(filter: {
  submissionId?: string;
  staffOnly?: boolean;
  limit?: number;
} = {}): Promise<CallLogEntry[]> {
  const data = await readJson(CALLS_FILE, emptyLog);
  let calls = data.calls ?? [];
  if (filter.submissionId) calls = calls.filter((c) => c.submissionId === filter.submissionId);
  if (filter.staffOnly) calls = calls.filter((c) => c.caller.role === "staff");
  calls = [...calls].sort((a, b) => b.createdAt - a.createdAt);
  if (filter.limit) calls = calls.slice(0, filter.limit);
  return calls;
}
