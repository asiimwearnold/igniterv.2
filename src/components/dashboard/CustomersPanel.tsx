"use client";

import { useEffect, useMemo, useState } from "react";
import { IconPhone } from "@tabler/icons-react";
import { useCall } from "@/components/call/CallProvider";
import PhoneContact from "./PhoneContact";
import { purposeLabels, type Purpose } from "@/lib/types";
import KpiStrip from "./ui/KpiStrip";
import ListState from "./ui/ListState";
import PageHead from "./ui/PageHead";
import Panel from "./ui/Panel";

type CustomerRow = {
  id: string;
  name: string;
  email?: string;
  phone: string;
  purposes: Purpose[];
  createdAt?: string;
  lastActivityAt?: string;
};

const BUYING: Purpose[] = ["buy_car", "buy_parts", "rent", "sell", "mechanic_service"];
const SELLING_HOSTING: Purpose[] = ["sell", "host"];
const STUDENT: Purpose[] = ["driving_school", "license"];

type Audience = "all" | "buying" | "selling" | "student";

function inAudience(c: CustomerRow, audience: Audience): boolean {
  if (audience === "all") return true;
  const p = c.purposes ?? [];
  if (audience === "buying") return p.some((x) => BUYING.includes(x));
  if (audience === "selling") return p.some((x) => SELLING_HOSTING.includes(x));
  return p.some((x) => STUDENT.includes(x));
}

function timeAgo(iso?: string) {
  if (!iso) return "—";
  const ms = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(ms)) return "—";
  const mins = Math.round(ms / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-UG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function CustomersPanel() {
  const { phase, callClient } = useCall();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [q, setQ] = useState("");
  const [audience, setAudience] = useState<Audience>("all");
  const [purpose, setPurpose] = useState<"all" | Purpose>("all");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/customers")
      .then((res) => {
        if (!res.ok) throw new Error("Could not load customers.");
        return res.json() as Promise<CustomerRow[]>;
      })
      .then((data) => {
        if (active) {
          setCustomers(Array.isArray(data) ? data : []);
          setLoadError(null);
        }
      })
      .catch((e: unknown) => {
        if (active) setLoadError(e instanceof Error ? e.message : "Could not load customers.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const availablePurposes = useMemo(() => {
    const seen = new Set<Purpose>();
    for (const c of customers) for (const p of c.purposes ?? []) seen.add(p);
    return [...seen];
  }, [customers]);

  const stats = useMemo(() => {
    let buying = 0;
    let sellingHosting = 0;
    let student = 0;
    for (const c of customers) {
      const p = c.purposes ?? [];
      if (p.some((x) => BUYING.includes(x))) buying++;
      if (p.some((x) => SELLING_HOSTING.includes(x))) sellingHosting++;
      if (p.some((x) => STUDENT.includes(x))) student++;
    }
    return { total: customers.length, buying, sellingHosting, student };
  }, [customers]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const compactNeedle = needle.replace(/\s/g, "");
    return customers.filter((c) => {
      if (!inAudience(c, audience)) return false;
      if (purpose !== "all" && !(c.purposes ?? []).includes(purpose)) return false;
      if (!needle) return true;
      return (
        c.name.toLowerCase().includes(needle) ||
        (c.email ?? "").toLowerCase().includes(needle) ||
        c.phone.replace(/\s/g, "").includes(compactNeedle)
      );
    });
  }, [customers, q, audience, purpose]);

  const idle = phase.kind === "idle";
  const hasFilter = audience !== "all" || purpose !== "all" || q.trim() !== "";
  const clearFilters = () => {
    setAudience("all");
    setPurpose("all");
    setQ("");
  };

  return (
    <>
      <PageHead
        title="Customers"
        sub="Every account on the platform · call a customer inside Ignite RV, no phone numbers needed"
      />

      <KpiStrip
        label="Filter customers"
        items={[
          {
            key: "all",
            label: "All accounts",
            value: stats.total,
            active: audience === "all" && purpose === "all",
            onSelect: () => {
              setAudience("all");
              setPurpose("all");
            },
          },
          {
            key: "buying",
            label: "Buyers & renters",
            value: stats.buying,
            active: audience === "buying",
            onSelect: () => {
              setAudience("buying");
              setPurpose("all");
            },
          },
          {
            key: "selling",
            label: "Sellers & hosts",
            value: stats.sellingHosting,
            active: audience === "selling",
            onSelect: () => {
              setAudience("selling");
              setPurpose("all");
            },
          },
          {
            key: "student",
            label: "Students & licence",
            value: stats.student,
            active: audience === "student",
            onSelect: () => {
              setAudience("student");
              setPurpose("all");
            },
          },
        ]}
      />

      <Panel
        title="Customers"
        meta={loading ? "Loading…" : `${filtered.length} shown`}
        actions={
          <>
            <input
              className="status-select"
              style={{ minWidth: 190 }}
              type="search"
              placeholder="Search name, email or phone…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search customers"
            />
            <select
              className="status-select"
              value={purpose}
              aria-label="Filter by purpose"
              onChange={(e) => setPurpose(e.target.value as "all" | Purpose)}
            >
              <option value="all">All purposes</option>
              {availablePurposes.map((p) => (
                <option key={p} value={p}>
                  {purposeLabels[p]}
                </option>
              ))}
            </select>
          </>
        }
      >
        {loading ? (
          <ListState kind="loading" rows={5} />
        ) : loadError ? (
          <ListState
            kind="error"
            message={loadError}
            onRetry={() => {
              setLoading(true);
              setLoadError(null);
              setReloadKey((k) => k + 1);
            }}
          />
        ) : filtered.length === 0 ? (
          <ListState
            kind="empty"
            message={
              customers.length === 0
                ? "No customer accounts yet. People create accounts from the Sign in / Create account page."
                : "No customers match your search."
            }
            action={
              hasFilter ? (
                <button type="button" className="dash-linkbtn" onClick={clearFilters}>
                  Clear filters
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="dashboard-table-wrap">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>Last active</th>
                  <th>Customer</th>
                  <th>Contact</th>
                  <th>Purposes</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <span className="dash-cell__sub">
                        {timeAgo(c.lastActivityAt ?? c.createdAt)}
                      </span>
                    </td>
                    <td>
                      <div className="dash-cell">
                        <span className="dash-cell__main dash-trunc" title={c.name}>
                          {c.name}
                        </span>
                        <span className="dash-cell__sub">
                          {(c.purposes ?? []).some((p) => SELLING_HOSTING.includes(p))
                            ? "Seller / host account"
                            : "Buyer / client account"}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="dash-cell">
                        {c.email && (
                          <a
                            href={`mailto:${c.email}`}
                            className="dash-cell__sub dash-trunc"
                            title={c.email}
                          >
                            {c.email}
                          </a>
                        )}
                        <span className="dash-cell__sub">
                          <PhoneContact phone={c.phone} name={c.name} />
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="dash-line dash-line--wrap">
                        {(c.purposes ?? []).length === 0 ? (
                          <span className="badge badge--pending">No purpose set</span>
                        ) : (
                          c.purposes.map((p) => (
                            <span key={p} className="badge badge--new">
                              {purposeLabels[p]}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="dash-num">
                      <div className="dash-actions">
                        <button
                          type="button"
                          className="btn-outline"
                          disabled={!idle}
                          onClick={() => callClient(c.id)}
                          style={{ gap: "0.35rem", opacity: idle ? 1 : 0.5 }}
                        >
                          <IconPhone size={14} aria-hidden /> Call
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}

