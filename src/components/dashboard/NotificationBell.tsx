"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { StaffNotification } from "@/lib/types";

type Feed = { notifications: StaffNotification[]; unread: number };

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

  return (
    <div className="notif">
      <button
        type="button"
        className="notif__trigger"
        aria-label={`Notifications${feed.unread ? `, ${feed.unread} unread` : ""}`}
        aria-expanded={open}
        onClick={() => {
          setOpen((prev) => !prev);
          if (!open) load();
        }}
      >
        <span aria-hidden>🔔</span>
        {feed.unread > 0 && <span className="notif__count">{feed.unread}</span>}
      </button>

      {open && (
        <>
          <div className="notif__overlay" onClick={() => setOpen(false)} aria-hidden />
          <div className="notif__panel" role="dialog" aria-label="Notifications">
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
                      <Link href={n.href} onClick={() => { void markRead(n.id); setOpen(false); }}>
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
        </>
      )}
    </div>
  );
}
