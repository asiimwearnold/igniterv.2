"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { IconChevronRight } from "@tabler/icons-react";

type TodayData = {
  counters: {
    awaitingContact: number;
    pendingReviews: number;
    bookingsToConfirm: number;
    licensesInProgress: number;
  };
  needsAction: {
    id: string;
    kind: string;
    who: string;
    what: string;
    age: string;
    href: string;
  }[];
  recent: {
    id: string;
    name: string;
    type: string;
    status: string;
    age: string;
  }[];
};

function ageLabel(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-UG", { day: "numeric", month: "short" });
}

const COUNTERS: { key: keyof TodayData["counters"]; label: string; href: string }[] = [
  { key: "awaitingContact", label: "Awaiting contact", href: "/dashboard/leads" },
  { key: "pendingReviews", label: "Pending reviews", href: "/dashboard/sell-requests" },
  { key: "bookingsToConfirm", label: "Bookings to confirm", href: "/dashboard/bookings" },
  { key: "licensesInProgress", label: "Licences in progress", href: "/dashboard/licenses" },
];

export default function TodayPanel() {
  const [data, setData] = useState<TodayData | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/today")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active) setData(json);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <div className="dashboard-page-title">
        <h2>Today</h2>
        <p>What needs your attention right now</p>
      </div>

      {!data ? (
        <div className="today-skel" aria-hidden="true">
          <div />
          <div />
          <div />
        </div>
      ) : (
        <>
          <div className="today-counters">
            {COUNTERS.map((c) => (
              <Link key={c.key} href={c.href} className="today-counter">
                <span className="today-counter__value">{data.counters[c.key]}</span>
                <span className="today-counter__label">{c.label}</span>
              </Link>
            ))}
          </div>

          <div className="today-section">
            <h3 className="today-heading">Needs action</h3>
            {data.needsAction.length === 0 ? (
              <p className="dashboard-empty">Nothing waiting on you. 🎉</p>
            ) : (
              <ul className="today-list">
                {data.needsAction.slice(0, 10).map((item) => (
                  <li key={item.id}>
                    <Link href={item.href} className="today-row">
                      <span className="today-row__main">
                        <strong>{item.who}</strong>
                        <span className="today-row__what">{item.what}</span>
                      </span>
                      <span className="today-row__age">{ageLabel(item.age)}</span>
                      <IconChevronRight size={18} stroke={2} aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {data.recent.length > 0 && (
            <div className="today-section">
              <h3 className="today-heading">Recent activity</h3>
              <ul className="today-list today-list--recent">
                {data.recent.map((r) => (
                  <li key={r.id}>
                    <div className="today-row">
                      <span className="today-row__main">
                        <strong>{r.name}</strong>
                        <span className="today-row__what">{r.type}</span>
                      </span>
                      <span className={`badge badge--${r.status}`}>{r.status}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </>
  );
}
