"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { IconChevronRight } from "@tabler/icons-react";
import { Skeleton } from "@/components/shell/Skeleton";
import { WORK_QUEUES } from "@/lib/workload";
import KpiStrip from "./ui/KpiStrip";
import ListState from "./ui/ListState";
import PageHead from "./ui/PageHead";
import Panel from "./ui/Panel";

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

// Same queue names and links the header gauge lists in its popover.
const COUNTERS = WORK_QUEUES;

export default function TodayPanel() {
  const [data, setData] = useState<TodayData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/today")
      .then((r) => {
        if (!r.ok) {
          throw new Error(r.status === 401 ? "Session expired. Sign in again." : "Could not load Today.");
        }
        return r.json() as Promise<TodayData>;
      })
      .then((json) => {
        if (active) {
          setData(json);
          setError(null);
        }
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : "Could not load Today.");
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const retry = useCallback(() => {
    setError(null);
    setData(null);
    setReloadKey((k) => k + 1);
  }, []);

  return (
    <>
      <PageHead
        title="Today"
        sub="What needs your attention right now"
        actions={
          <Link href="/dashboard/board" className="dash-linkbtn">
            Open board →
          </Link>
        }
      />

      {error && !data ? (
        <Panel>
          <ListState kind="error" message={error} onRetry={retry} />
        </Panel>
      ) : !data ? (
        <div className="dash-liststate dash-liststate--loading" aria-hidden="true">
          <div className="dash-kpis">
            {COUNTERS.map((c) => (
              <Skeleton key={c.key} style={{ height: "64px" }} />
            ))}
          </div>
          <Skeleton style={{ height: "200px" }} />
        </div>
      ) : (
        <>
          <KpiStrip
            label="Today's counters"
            items={COUNTERS.map((c) => ({
              key: c.key,
              label: c.label,
              value: data.counters[c.key],
              href: c.href,
            }))}
          />

          <div className="dash-grid--2">
            <Panel
              title="Needs action"
              meta={`${data.needsAction.length} waiting`}
              actions={
                <Link href="/dashboard/board" className="dash-linkbtn">
                  Board →
                </Link>
              }
            >
              {data.needsAction.length === 0 ? (
                <ListState kind="empty" message="Nothing waiting on you." />
              ) : (
                <ul className="dash-rows">
                  {data.needsAction.slice(0, 10).map((item) => (
                    <li key={item.id}>
                      <Link href={item.href} className="dash-row">
                        <span className="dash-row__main">
                          <strong>{item.who}</strong>
                          <span className="dash-row__sub">{item.what}</span>
                        </span>
                        <span className="dash-row__age">{ageLabel(item.age)}</span>
                        <IconChevronRight size={16} stroke={2} aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Recent activity" meta={`${data.recent.length} latest`}>
              {data.recent.length === 0 ? (
                <ListState kind="empty" message="No recent website requests." />
              ) : (
                <ul className="dash-rows">
                  {data.recent.map((r) => (
                    <li key={r.id} className="dash-row">
                      <span className="dash-row__main">
                        <strong>{r.name}</strong>
                        <span className="dash-row__sub">{r.type}</span>
                      </span>
                      <span className={`badge badge--${r.status}`}>{r.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </>
      )}
    </>
  );
}

