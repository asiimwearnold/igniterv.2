"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  IconMicrophone,
  IconMicrophoneOff,
  IconPhone,
  IconPhoneOff,
} from "@tabler/icons-react";
import { getIceServers, getLocalAudioStream } from "@/lib/webrtc";
import type { CallIceCandidate, CallSession } from "@/lib/calls-store";
import { toast } from "@/components/shell/Toast";

type Phase =
  | { kind: "idle" }
  | { kind: "outgoing"; id: string; to: string }
  | { kind: "incoming"; id: string; from: string }
  | { kind: "active"; id: string; with: string; muted: boolean; startedAt: number };

type CallApi = {
  phase: Phase;
  callMechanic: (mechanicId: string, bookingId?: string) => Promise<void>;
  callCustomer: (bookingId: string) => Promise<void>;
  accept: () => Promise<void>;
  decline: () => Promise<void>;
  hangup: () => Promise<void>;
  toggleMute: () => void;
};

const CallContext = createContext<CallApi | null>(null);

export function useCall(): CallApi {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error("useCall must be used within CallProvider");
  return ctx;
}

export function CallProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [now, setNow] = useState(0);

  const phaseRef = useRef<Phase>({ kind: "idle" });
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const incomingRef = useRef<CallSession | null>(null);
  const pollTimer = useRef<number | null>(null);
  const iceSeen = useRef({ caller: 0, callee: 0 });

  const setPhaseBoth = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);

  const stopPoll = useCallback(() => {
    if (pollTimer.current !== null) {
      window.clearInterval(pollTimer.current);
      pollTimer.current = null;
    }
  }, []);

  const teardown = useCallback(() => {
    stopPoll();
    try {
      pcRef.current?.close();
    } catch {}
    pcRef.current = null;
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    } catch {}
    streamRef.current = null;
    incomingRef.current = null;
    iceSeen.current = { caller: 0, callee: 0 };
  }, [stopPoll]);

  const signal = useCallback((id: string, payload: unknown) => {
    return fetch(`/api/calls/${id}/signal`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  }, []);

  const applyIce = useCallback(
    (pc: RTCPeerConnection, candidates: CallIceCandidate[], start: number) => {
      for (let i = start; i < candidates.length; i++) {
        const c = candidates[i];
        pc.addIceCandidate({
          candidate: c.candidate,
          sdpMid: c.sdpMid ?? undefined,
          sdpMLineIndex: c.sdpMLineIndex ?? undefined,
          usernameFragment: c.usernameFragment ?? undefined,
        }).catch(() => {});
      }
    },
    [],
  );

  const beginCaller = useCallback(
    async (id: string, to: string) => {
      try {
        const stream = await getLocalAudioStream();
        streamRef.current = stream;
        const pc = new RTCPeerConnection({ iceServers: getIceServers() });
        pcRef.current = pc;
        stream.getTracks().forEach((t) => pc.addTrack(t, stream));
        pc.onicecandidate = (e) => {
          if (e.candidate) signal(id, { kind: "ice", candidate: e.candidate.toJSON() });
        };
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await signal(id, { kind: "offer", sdp: offer.sdp });

        let answered = false;
        pollTimer.current = window.setInterval(async () => {
          try {
            const res = await fetch(`/api/calls/${id}`);
            if (!res.ok) return;
            const call: CallSession = (await res.json()).call;
            if (call.answer && !answered) {
              answered = true;
              await pc.setRemoteDescription(call.answer);
            }
            applyIce(pc, call.calleeIce, iceSeen.current.callee);
            iceSeen.current.callee = call.calleeIce.length;
            if (call.status === "accepted") {
              stopPoll();
              setPhaseBoth({ kind: "active", id, with: to, muted: false, startedAt: Date.now() });
            } else if (call.status !== "ringing") {
              stopPoll();
              teardown();
              setPhaseBoth({ kind: "idle" });
            }
          } catch {}
        }, 1000);
      } catch {
        teardown();
        setPhaseBoth({ kind: "idle" });
      }
    },
    [signal, applyIce, setPhaseBoth, stopPoll, teardown],
  );

  const beginCallee = useCallback(
    async (s: CallSession) => {
      try {
        const stream = await getLocalAudioStream();
        streamRef.current = stream;
        const pc = new RTCPeerConnection({ iceServers: getIceServers() });
        pcRef.current = pc;
        stream.getTracks().forEach((t) => pc.addTrack(t, stream));
        pc.onicecandidate = (e) => {
          if (e.candidate) signal(s.id, { kind: "ice", candidate: e.candidate.toJSON() });
        };
        if (s.offer) await pc.setRemoteDescription(s.offer);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await signal(s.id, { kind: "answer", sdp: answer.sdp });

        pollTimer.current = window.setInterval(async () => {
          try {
            const res = await fetch(`/api/calls/${s.id}`);
            if (!res.ok) return;
            const call: CallSession = (await res.json()).call;
            applyIce(pc, call.callerIce, iceSeen.current.caller);
            iceSeen.current.caller = call.callerIce.length;
            if (call.status === "ended" || call.status === "failed") {
              stopPoll();
              teardown();
              setPhaseBoth({ kind: "idle" });
            }
          } catch {}
        }, 1000);
      } catch {
        await fetch(`/api/calls/${s.id}/end`, { method: "POST" }).catch(() => {});
        teardown();
        setPhaseBoth({ kind: "idle" });
      }
    },
    [signal, applyIce, setPhaseBoth, stopPoll, teardown],
  );

  const callMechanic = useCallback(
    async (mechanicId: string, bookingId?: string) => {
      if (phaseRef.current.kind !== "idle") return;
      const res = await fetch("/api/calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mechanicId, bookingId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(typeof json.error === "string" ? json.error : "Could not start the call.", "error");
        return;
      }
      const call: CallSession = json.call;
      setPhaseBoth({ kind: "outgoing", id: call.id, to: call.callee.name });
      await beginCaller(call.id, call.callee.name);
    },
    [beginCaller, setPhaseBoth],
  );

  const callCustomer = useCallback(
    async (bookingId: string) => {
      if (phaseRef.current.kind !== "idle") return;
      const res = await fetch("/api/calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(typeof json.error === "string" ? json.error : "Could not start the call.", "error");
        return;
      }
      const call: CallSession = json.call;
      setPhaseBoth({ kind: "outgoing", id: call.id, to: call.callee.name });
      await beginCaller(call.id, call.callee.name);
    },
    [beginCaller, setPhaseBoth],
  );

  const accept = useCallback(async () => {
    const s = incomingRef.current;
    if (!s) return;
    await fetch(`/api/calls/${s.id}/accept`, { method: "POST" }).catch(() => {});
    setPhaseBoth({ kind: "active", id: s.id, with: s.caller.name, muted: false, startedAt: Date.now() });
    await beginCallee(s);
  }, [beginCallee, setPhaseBoth]);

  const decline = useCallback(async () => {
    const s = incomingRef.current;
    if (!s) return;
    await fetch(`/api/calls/${s.id}/decline`, { method: "POST" }).catch(() => {});
    teardown();
    setPhaseBoth({ kind: "idle" });
  }, [setPhaseBoth, teardown]);

  const hangup = useCallback(async () => {
    const p = phaseRef.current;
    if (p.kind === "idle") return;
    await fetch(`/api/calls/${p.id}/end`, { method: "POST" }).catch(() => {});
    teardown();
    setPhaseBoth({ kind: "idle" });
  }, [setPhaseBoth, teardown]);

  const toggleMute = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      const tracks = stream.getAudioTracks();
      const next = !tracks.every((t) => t.enabled);
      tracks.forEach((t) => (t.enabled = next));
      const current = phaseRef.current;
      if (current.kind === "active") {
        setPhaseBoth({ ...current, muted: !next });
      }
    }
  }, [setPhaseBoth]);

  // Poll for incoming calls while idle (the app is open and signed in).
  useEffect(() => {
    const timer = window.setInterval(async () => {
      if (phaseRef.current.kind !== "idle") return;
      try {
        const res = await fetch("/api/calls/incoming");
        if (!res.ok) return;
        const json = await res.json();
        const call: CallSession | null = json.call;
        if (call && call.status === "ringing" && call.offer) {
          incomingRef.current = call;
          setPhaseBoth({ kind: "incoming", id: call.id, from: call.caller.name });
        }
      } catch {}
    }, 3000);
    return () => window.clearInterval(timer);
  }, [setPhaseBoth]);

  // Active-call timer.
  useEffect(() => {
    if (phase.kind !== "active") return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [phase.kind]);

  const api: CallApi = { phase, callMechanic, callCustomer, accept, decline, hangup, toggleMute };

  const initials = (name: string) =>
    name
      .split(/\s+/)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .slice(0, 2)
      .join("");

  const elapsed = phase.kind === "active" ? Math.max(0, Math.floor((now - phase.startedAt) / 1000)) : 0;
  const mmss = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;

  return (
    <CallContext.Provider value={api}>
      {children}
      {typeof document !== "undefined" &&
        createPortal(
          phase.kind === "incoming" ? (
            <div className="call-overlay" role="dialog" aria-modal="true" aria-label="Incoming call">
              <div className="call-ring">
                <div className="mech-avatar mech-avatar--lg" aria-hidden>{initials(phase.from)}</div>
                <h2 className="call-ring__name">{phase.from}</h2>
                <p className="call-ring__sub">Incoming call on Ignite RV</p>
                <div className="call-ring__actions">
                  <button type="button" className="call-btn call-btn--end" onClick={decline} aria-label="Decline">
                    <IconPhoneOff size={22} />
                  </button>
                  <button type="button" className="call-btn call-btn--accept" onClick={accept} aria-label="Accept">
                    <IconPhone size={22} />
                  </button>
                </div>
              </div>
            </div>
          ) : phase.kind === "outgoing" ? (
            <div className="call-overlay" role="dialog" aria-modal="true" aria-label="Calling">
              <div className="call-ring">
                <p className="call-ring__sub">Calling…</p>
                <h2 className="call-ring__name">{phase.to}</h2>
                <div className="call-ring__actions">
                  <button type="button" className="call-btn call-btn--end" onClick={hangup} aria-label="Cancel call">
                    <IconPhoneOff size={22} />
                  </button>
                </div>
              </div>
            </div>
          ) : phase.kind === "active" ? (
            <div className="call-bar" role="region" aria-label="Call in progress">
              <span className="call-bar__name">{phase.with}</span>
              <span className="call-bar__timer">{mmss}</span>
              <button type="button" className="call-bar__btn" onClick={toggleMute} aria-pressed={phase.muted} aria-label={phase.muted ? "Unmute" : "Mute"}>
                {phase.muted ? <IconMicrophoneOff size={18} /> : <IconMicrophone size={18} />}
              </button>
              <button type="button" className="call-bar__btn call-bar__end" onClick={hangup} aria-label="End call">
                <IconPhoneOff size={18} />
              </button>
            </div>
          ) : null,
          document.body,
        )}
    </CallContext.Provider>
  );
}



