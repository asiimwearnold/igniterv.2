"use client";

import { useEffect, useMemo, useState } from "react";
import { IconPhone } from "@tabler/icons-react";
import { useCall } from "@/components/call/CallProvider";
import PhoneContact from "./PhoneContact";
import { purposeLabels, type Purpose } from "@/lib/types";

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
  const [purpose, setPurpose] = useState<"all" | Purpose>("all");

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/customers")
      .then((res) => (res.ok ? res.json() : []))
      .then((data: CustomerRow[]) => {
        if (active) setCustomers(Array.isArray(data) ? data : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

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
      if (purpose !== "all" && !(c.purposes ?? []).includes(purpose)) return false;
      if (!needle) return true;
      return (
        c.name.toLowerCase().includes(needle) ||
        (c.email ?? "").toLowerCase().includes(needle) ||
        c.phone.replace(/\s/g, "").includes(compactNeedle)
      );
    });
  }, [customers, q, purpose]);

  const idle = phase.kind === "idle";

  return (
    <>
      <div className="dashboard-page-title">
        <h2>Customers</h2>
        <p>
          Every account on the platform. Call a customer directly inside Ignite
          RV — their device rings and they answer in the app, no phone numbers
          or external apps needed.
        </p>
      </div>

      <div className="dashboard-stats">
        <div className="stat-card">
          <div className="stat-value">{stats.total}</div>
          <div className="stat-title">Total accounts</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.buying}</div>
          <div className="stat-title">Buyers &amp; renters</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.sellingHosting}</div>
          <div className="stat-title">Sellers &amp; hosts</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.student}</div>
          <div className="stat-title">Students &amp; licence</div>
        </div>
      </div>

      <div className="dashboard-search">
        <input
          type="search"
          placeholder="Search by name, email or phone…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search customers"
        />
      </div>

      <div className="dashboard-filters">
        <button
          type="button"
          className={`filter-btn${purpose === "all" ? " active" : ""}`}
          onClick={() => setPurpose("all")}
        >
          All
        </button>
        {availablePurposes.map((p) => (
          <button
            key={p}
            type="button"
            className={`filter-btn${purpose === p ? " active" : ""}`}
            onClick={() => setPurpose(p)}
          >
            {purposeLabels[p]}
          </button>
        ))}
      </div>

      <div className="dashboard-table-wrap">
        {filtered.length === 0 ? (
          <p className="dashboard-empty">
            {customers.length === 0
              ? "No customer accounts yet. People create accounts from the Sign in / Create account page."
              : "No customers match your search."}
          </p>
        ) : (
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
                    {timeAgo(c.lastActivityAt ?? c.createdAt)}
                  </td>
                  <td>
                    <strong>{c.name}</strong>
                    <div style={{ color: "#888", fontSize: "0.78rem" }}>
                      {(c.purposes ?? []).some((p) => SELLING_HOSTING.includes(p))
                        ? "Seller / host account"
                        : "Buyer / client account"}
                    </div>
                  </td>
                  <td>
                    {c.email && (
                      <div style={{ color: "#888", fontSize: "0.8rem" }}>
                        <a href={`mailto:${c.email}`}>{c.email}</a>
                      </div>
                    )}
                    <div style={{ color: "#888", fontSize: "0.8rem" }}>
                      <PhoneContact phone={c.phone} name={c.name} />
                    </div>
                  </td>
                  <td>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3rem" }}>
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
                  <td>
                    <button
                      type="button"
                      className="btn-outline"
                      disabled={!idle}
                      onClick={() => callClient(c.id)}
                      style={{ gap: "0.35rem", opacity: idle ? 1 : 0.5 }}
                    >
                      <IconPhone size={16} aria-hidden /> Call
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

