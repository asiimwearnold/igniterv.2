"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BAND_BACKDROP_EVENT, type BandBackdropEventDetail } from "@/lib/band-events";
import { resizeImageFile } from "@/lib/image-resize";
import Panel from "./ui/Panel";

/**
 * Settings panel for the shared workload band backdrop (admin only).
 *
 * The photo is one card background for the whole dashboard; each agent's knob
 * still picks their own car overlay on top of it. Uploads are resized in the
 * browser to a 1920px long side, then sent to /api/dashboard/preferences/
 * backdrop. On success the band swaps the photo in place through
 * BAND_BACKDROP_EVENT, so no reload is needed.
 *
 * The band is about 5:1 while a photo is usually 16:9, so the card shows only
 * a slice of the photo's height. The Vertical position slider picks that
 * slice; the preview is the card's own crop, so the dial and needle can be
 * found before leaving the panel. Saves are debounced while dragging and
 * flushed on release or blur.
 */
export default function BandBackdropPanel() {
  const [backdrop, setBackdrop] = useState<string | null>(null);
  const [focus, setFocus] = useState(50);
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState<"ok" | "err">("ok");
  const inputRef = useRef<HTMLInputElement>(null);
  // Focus the server last accepted, for reverting a failed save.
  const savedFocus = useRef(50);
  const pendingFocus = useRef<number | null>(null);
  const saveTimer = useRef<number | null>(null);
  const backdropRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/preferences")
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { backdrop?: string | null; backdropFocus?: number | null } | null) => {
        if (!active || !json) return;
        backdropRef.current = json.backdrop ?? null;
        setBackdrop(json.backdrop ?? null);
        const next = json.backdropFocus ?? 50;
        savedFocus.current = next;
        setFocus(next);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  function announce(url: string | null, nextFocus?: number) {
    window.dispatchEvent(
      new CustomEvent<BandBackdropEventDetail>(BAND_BACKDROP_EVENT, {
        detail: { url, focus: nextFocus },
      }),
    );
  }

  const persistFocus = useCallback(async (next: number) => {
    pendingFocus.current = null;
    try {
      const res = await fetch("/api/dashboard/preferences/backdrop", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ focus: next }),
      });
      if (!res.ok) throw new Error("Save failed");
      savedFocus.current = next;
    } catch {
      // Put the band and the preview back on the slice the server still holds.
      const fallback = savedFocus.current;
      setFocus(fallback);
      announce(backdropRef.current, fallback);
      setMsgType("err");
      setMsg("Could not save the photo position.");
    }
  }, []);

  // A drag still inside the debounce when the panel closes must not be lost:
  // flush the pending focus on unmount.
  useEffect(() => {
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      const pending = pendingFocus.current;
      pendingFocus.current = null;
      if (pending !== null) void persistFocus(pending);
    };
  }, [persistFocus]);

  function moveFocus(next: number) {
    setFocus(next);
    setMsg("");
    announce(backdrop, next);
    pendingFocus.current = next;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveTimer.current = null;
      void persistFocus(next);
    }, 300);
  }

  function flushFocus() {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const pending = pendingFocus.current;
    if (pending !== null) void persistFocus(pending);
  }

  async function handleFile(file: File) {
    setBusy("upload");
    setMsg("");
    try {
      const resized = await resizeImageFile(file, { maxSide: 1920, quality: 0.82 });
      const body = new FormData();
      body.append("file", resized);
      const res = await fetch("/api/dashboard/preferences/backdrop", { method: "POST", body });
      const json = (await res.json().catch(() => ({}))) as {
        backdrop?: unknown;
        backdropFocus?: unknown;
        error?: unknown;
      };
      if (!res.ok || typeof json.backdrop !== "string") {
        throw new Error(
          typeof json.error === "string" ? json.error : "Could not upload that photo.",
        );
      }
      const nextFocus = typeof json.backdropFocus === "number" ? json.backdropFocus : 50;
      backdropRef.current = json.backdrop;
      setBackdrop(json.backdrop);
      setFocus(nextFocus);
      savedFocus.current = nextFocus;
      announce(json.backdrop, nextFocus);
      setMsgType("ok");
      setMsg("Photo saved. It now sits behind the gauge on every dashboard page.");
    } catch (e) {
      setMsgType("err");
      setMsg(e instanceof Error ? e.message : "Could not upload that photo.");
    } finally {
      setBusy(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function handleRemove() {
    setBusy("remove");
    setMsg("");
    try {
      const res = await fetch("/api/dashboard/preferences/backdrop", { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as { error?: unknown };
      if (!res.ok) {
        throw new Error(
          typeof json.error === "string" ? json.error : "Could not remove the photo.",
        );
      }
      backdropRef.current = null;
      setBackdrop(null);
      setFocus(50);
      savedFocus.current = 50;
      announce(null);
      setMsgType("ok");
      setMsg("Photo removed. The band is back to each agent's car artwork.");
    } catch (e) {
      setMsgType("err");
      setMsg(e instanceof Error ? e.message : "Could not remove the photo.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Panel title="Workload band" className="dash-panel--pad">
      <p className="band-panel__hint">
        A photo behind the gauge on every dashboard page. Agents still pick their own car
        overlay with the knob on the band. Only administrators can change the photo.
      </p>
      <div
        className={`band-preview${backdrop ? " band-preview--photo" : ""}`}
        style={
          backdrop
            ? { backgroundImage: `url("${backdrop}")`, backgroundPosition: `50% ${focus}%` }
            : undefined
        }
        role="img"
        aria-label={backdrop ? "Current workload band photo" : "No workload band photo yet"}
      >
        {backdrop ? null : <span>No photo yet: the band shows each agent&apos;s car artwork.</span>}
      </div>
      {backdrop ? (
        <div className="band-panel__focus">
          <label htmlFor="band-focus">Vertical position</label>
          <input
            id="band-focus"
            type="range"
            min={0}
            max={100}
            step={1}
            value={focus}
            disabled={busy !== null}
            aria-describedby="band-focus-hint"
            onChange={(e) => moveFocus(Number(e.target.value))}
            onPointerUp={flushFocus}
            onKeyUp={flushFocus}
            onBlur={flushFocus}
          />
          <output htmlFor="band-focus" className="band-panel__focus-value">
            {focus}%
          </output>
          <p id="band-focus-hint" className="band-panel__focus-hint">
            The card shows a wide slice of the photo. Slide down to bring the dial and the
            needle into view; the preview shows what the card will show.
          </p>
        </div>
      ) : null}
      <div className="band-panel__actions">
        <label className="upload-btn">
          {busy === "upload" ? "Uploading…" : backdrop ? "Replace photo" : "Upload photo"}
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            disabled={busy !== null}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
            }}
          />
        </label>
        {backdrop ? (
          <button
            type="button"
            className="upload-btn upload-btn--danger"
            disabled={busy !== null}
            onClick={() => void handleRemove()}
          >
            {busy === "remove" ? "Removing…" : "Remove photo"}
          </button>
        ) : null}
      </div>
      {msg ? (
        <p
          className={msgType === "ok" ? "dashboard-msg" : "dashboard-error"}
          style={{ marginTop: "0.75rem" }}
        >
          {msg}
        </p>
      ) : null}
    </Panel>
  );
}
