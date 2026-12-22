"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { StaffNotification } from "@/lib/types";

type Feed = { notifications: StaffNotification[]; unread: number };
type PanelPos = { top: number; left: number; width: number; maxHeight: number };

const EDGE = 8;
const PANEL_MAX_W = 360;
const PANEL_MAX_H = 420;

function timeAgo(iso: string) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

/** Header bell: in-app staff notifications scoped to the agent's role/queue. */
export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [feed, setFeed] = useState<Feed>({ notifications: [], unread: 0 });
  const [pos, setPos] = useState<PanelPos | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const lastPath = useRef(pathname);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard/notifications");
      if (res.ok) setFeed(await res.json());
    } catch {
      // ignore polling errors
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
    const timer = window.setInterval(load, 30000);
    return () => window.clearInterval(timer);
  }, [load]);

  /** Anchor the portalled panel under the bell, clamped inside the viewport. */
  const measure = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(PANEL_MAX_W, vw - EDGE * 2);
    const left = Math.max(EDGE, Math.min(rect.right - width, vw - width - EDGE));
    const top = rect.bottom + EDGE;
    setPos({
      top,
      left,
      width,
      maxHeight: Math.min(PANEL_MAX_H, Math.max(160, vh - top - EDGE)),
    });
  }, []);

  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  // While open: Escape closes, and the panel follows the bell on resize/scroll.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, measure]);

  // Move focus into the dialog once it is painted.
  useEffect(() => {
    if (open) panelRef.current?.focus({ preventScroll: true });
  }, [open, pos]);

  // Navigating away (e.g. browser Back) dismisses the panel.
  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    queueMicrotask(() => setOpen(false));
  }, [pathname]);

  async function markAllRead() {
    const res = await fetch("/api/dashboard/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    });
    if (res.ok) setFeed(await res.json());
  }

  async function markRead(id: string) {
    const res = await fetch("/api/dashboard/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) setFeed(await res.json());
  }

  // The panel is portalled to <body> and positioned with fixed coordinates from
  // the bell's rect: it can never be clipped by a scroll container or trapped
  // under the dashboard sidebar/header stacking contexts.
  const panel =
    open && pos && typeof document !== "undefined"
      ? createPortal(
          <>
            <div className="notif__overlay" onClick={() => close(true)} aria-hidden />
            <div
              ref={panelRef}
              className="notif__panel"
              role="dialog"
              aria-modal="true"
              aria-label="Notifications"
              tabIndex={-1}
              style={{ top: pos.top, left: pos.left, width: pos.width, maxHeight: pos.maxHeight }}
            >
              <div className="notif__head">
                <strong>Notifications</strong>
                {feed.unread > 0 && (
                  <button type="button" className="notif__mark" onClick={markAllRead}>
                    Mark all read
                  </button>
                )}
              </div>
              {feed.notifications.length === 0 ? (
                <p className="notif__empty">No notifications yet.</p>
              ) : (
                <ul className="notif__list">
                  {feed.notifications.map((n) => (
                    <li key={n.id} className={n.readAt ? "notif__item" : "notif__item notif__item--unread"}>
                      {n.href ? (
                        <Link href={n.href} onClick={() => { void markRead(n.id); close(); }}>
                          <strong>{n.title}</strong>
                          <span>{n.body}</span>
                          <em>{timeAgo(n.createdAt)}</em>
                        </Link>
                      ) : (
                        <button type="button" onClick={() => markRead(n.id)}>
                          <strong>{n.title}</strong>
                          <span>{n.body}</span>
                          <em>{timeAgo(n.createdAt)}</em>
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>,
          document.body,
        )
      : null;

  return (
    <div className="notif">
      <button
        ref={triggerRef}
        type="button"
        className="notif__trigger"
        aria-label={`Notifications${feed.unread ? `, ${feed.unread} unread` : ""}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          if (open) {
            close();
            return;
          }
          measure();
          setOpen(true);
          load();
        }}
      >
        <span aria-hidden>🔔</span>
        {feed.unread > 0 && <span className="notif__count">{feed.unread}</span>}
      </button>

      {panel}
    </div>
  );
}
