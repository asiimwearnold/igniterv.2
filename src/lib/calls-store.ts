import { promises as fs } from "fs";
import path from "path";

export type CallParty = {
  role: "customer" | "provider";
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

const RING_TIMEOUT_MS = 90_000;
const MAX_AGE_MS = 2 * 60 * 60 * 1000;

/** In-memory signaling sessions. Single-instance, matching the JSON file DB. */
const sessions = new Map<string, CallSession>();

const LOG_PATH = path.join(process.cwd(), "data", "calls.json");
type CallLogFile = { calls: CallLogEntry[] };

export type CallLogEntry = {
  id: string;
  bookingId?: string;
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

/** Expire stale ringing calls and drop ancient sessions. */
function prune() {
  const now = Date.now();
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

export function createCallSession(input: {
  caller: CallParty;
  callee: CallParty;
  bookingId?: string;
}): CallSession {
  prune();
  const session: CallSession = {
    id: crypto.randomUUID(),
    bookingId: input.bookingId,
    caller: input.caller,
    callee: input.callee,
    status: "ringing",
    callerIce: [],
    calleeIce: [],
    createdAt: Date.now(),
  };
  sessions.set(session.id, session);
  return session;
}

export function getCallSession(id: string): CallSession | null {
  prune();
  return sessions.get(id) ?? null;
}

export function patchCallSession(
  id: string,
  patch: Partial<CallSession>,
): CallSession | null {
  const current = sessions.get(id);
  if (!current) return null;
  const next: CallSession = { ...current, ...patch };
  sessions.set(id, next);
  if (
    (next.status === "declined" || next.status === "ended" || next.status === "missed" || next.status === "failed") &&
    next.status !== current.status
  ) {
    void logCall(next);
  }
  return next;
}

/** First ringing call where `party` is the callee. */
export function incomingFor(party: CallParty): CallSession | null {
  prune();
  for (const s of sessions.values()) {
    if (s.status === "ringing" && sameParty(s.callee, party)) return s;
  }
  return null;
}

function logCall(s: CallSession): Promise<void> {
  return (async () => {
    try {
      await fs.mkdir(path.dirname(LOG_PATH), { recursive: true });
      const raw = await fs.readFile(LOG_PATH, "utf-8").catch(() => "{}");
      const parsed = JSON.parse(raw) as CallLogFile;
      const calls = parsed.calls ?? [];
      const entry: CallLogEntry = {
        id: s.id,
        bookingId: s.bookingId,
        caller: s.caller,
        callee: s.callee,
        status: s.status,
        createdAt: s.createdAt,
        endedAt: s.endedAt,
        durationSec: s.acceptedAt && s.endedAt ? Math.round((s.endedAt - s.acceptedAt) / 1000) : undefined,
      };
      const idx = calls.findIndex((c) => c.id === s.id);
      if (idx >= 0) calls[idx] = entry;
      else calls.push(entry);
      await fs.writeFile(LOG_PATH, JSON.stringify({ calls }, null, 2));
    } catch {
      /* call log is best-effort */
    }
  })();
}
