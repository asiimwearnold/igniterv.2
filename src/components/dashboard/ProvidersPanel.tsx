"use client";

import Link from "next/link";
import PhoneContact from "./PhoneContact";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { SafeProvider } from "@/lib/providers-store";
import {
  providerKindLabels,
  providerStatusLabels,
} from "@/lib/types";
import { formatUGX } from "@/lib/pricing";

/** Mirrors the server's isDirectContactActive() without pulling in server code. */
function directActive(p: SafeProvider): boolean {
  const s = p.subscription;
  if (!s || s.status !== "active") return false;
  if (!s.currentPeriodEnd) return true;
  return new Date(s.currentPeriodEnd).getTime() > Date.now();
}

export default function ProvidersPanel() {
  const [providers, setProviders] = useState<SafeProvider[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState<"ok" | "err">("ok");

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/providers");
    if (res.ok) setProviders(await res.json());
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/providers")
      .then((res) => (res.ok ? res.json() : []))
      .then((data: SafeProvider[]) => {
        if (active) setProviders(Array.isArray(data) ? data : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function act(id: string, action: "approve" | "reject", note?: string) {
    setBusy(id);
    setMsg("");
    const res = await fetch("/api/dashboard/providers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action, note }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (res.ok) {
      setMsg(
        action === "approve"
          ? json.publishedId
            ? "Partner approved — their garage is now live in the mechanics directory."
            : "Partner approved."
          : "Partner application rejected.",
      );
      setMsgType("ok");
      load();
    } else {
      setMsg(json.error ?? "Action failed.");
      setMsgType("err");
    }
  }

  async function remove(id: string, name: string) {
    if (!confirm(`Delete the partner account for "${name}"? This also removes any published directory listing.`)) return;
    setBusy(id);
    const res = await fetch(`/api/dashboard/providers?id=${id}`, { method: "DELETE" });
    setBusy(null);
    if (res.ok) {
      setMsg("Partner account deleted.");
      setMsgType("ok");
      load();
    } else {
      setMsg("Delete failed.");
      setMsgType("err");
    }
  }

  async function toggleSub(p: SafeProvider) {
    const active = directActive(p);
    setBusy(p.id);
    setMsg("");
    const res = await fetch("/api/dashboard/providers/subscription", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        active
          ? { id: p.id, action: "cancel" }
          : { id: p.id, action: "activate", months: 1 },
      ),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (res.ok) {
      setMsg(
        active
          ? "Direct subscription cancelled."
          : "Direct subscription activated for 1 month.",
      );
      setMsgType("ok");
      load();
    } else {
      setMsg(
        typeof json.error === "string" ? json.error : "Subscription update failed.",
      );
      setMsgType("err");
    }
  }

  const stats = useMemo(() => {
    const approved = providers.filter((p) => p.status === "approved");
    return {
      pending: providers.filter((p) => p.status === "pending").length,
      approved: approved.length,
      rejected: providers.filter((p) => p.status === "rejected").length,
      mechanics: approved.filter((p) => p.kind === "mechanic").length,
    };
  }, [providers]);

  return (
    <>
      <div className="dashboard-page-title">
        <h2>Partners</h2>
        <p>
          Mechanics, equipment resellers and driving instructors who created a
          partner account — approve to verify them and publish mechanics to the
          public directory
        </p>
      </div>

      <div className="dashboard-stats">
        <div className="stat-card">
          <div className="stat-value">{stats.pending}</div>
          <div className="stat-title">Pending review</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.approved}</div>
          <div className="stat-title">Approved partners</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.mechanics}</div>
          <div className="stat-title">Live mechanic listings</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.rejected}</div>
          <div className="stat-title">Rejected</div>
        </div>
      </div>

      {msg && (
        <p
          className={msgType === "ok" ? "dashboard-msg" : "dashboard-error"}
          style={{ marginBottom: "1rem", marginTop: 0 }}
        >
          {msg}
        </p>
      )}

      <div className="dashboard-table-wrap">
        {providers.length === 0 ? (
          <p className="dashboard-empty">
            No partner accounts yet. Mechanics, equipment resellers and driving
            instructors sign up from the /partners page.
          </p>
        ) : (
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Joined</th>
                <th>Partner</th>
                <th>Type &amp; services</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {providers.map((p) => (
                <tr key={p.id}>
                  <td>
                    {new Date(p.createdAt).toLocaleDateString("en-UG", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td>
                    <strong>{p.businessName}</strong>
                    <div style={{ color: "#888", fontSize: "0.8rem" }}>
                      {p.contactName} · <PhoneContact phone={p.phone} name={p.contactName} />
                    </div>
                    <div style={{ color: "#888", fontSize: "0.8rem" }}>
                      <a href={`mailto:${p.email}`}>{p.email}</a>
                    </div>
                    <div style={{ color: "#888", fontSize: "0.78rem" }}>{p.location}</div>
                  </td>
                  <td>
                    <span className="badge badge--pending">
                      {providerKindLabels[p.kind]}
                    </span>
                    <div style={{ color: "#aaa", fontSize: "0.78rem", marginTop: "0.3rem", maxWidth: 260 }}>
                      {p.services.join(" · ")}
                    </div>
                    {p.priceFrom ? (
                      <div style={{ color: "#7ee2a0", fontSize: "0.78rem" }}>
                        From {formatUGX(p.priceFrom)}
                      </div>
                    ) : null}
                    {p.description && (
                      <div style={{ color: "#777", fontSize: "0.75rem", maxWidth: 260 }}>
                        {p.description}
                      </div>
                    )}
                  </td>
                  <td>
                    <span className={`badge badge--${p.status}`}>
                      {providerStatusLabels[p.status]}
                    </span>
                    {p.kind === "mechanic" && p.status === "approved" && (
                      <div
                        style={{
                          fontSize: "0.76rem",
                          marginTop: "0.35rem",
                          color: directActive(p) ? "#7ee2a0" : "#888",
                        }}
                      >
                        {directActive(p)
                          ? "Direct contact active"
                          : "Direct contact off"}
                      </div>
                    )}
                    {p.publishedId && (
                      <div style={{ marginTop: "0.35rem" }}>
                        <Link
                          href="/mechanics"
                          className="service-link"
                          style={{ fontSize: "0.78rem" }}
                        >
                          View in directory →
                        </Link>
                      </div>
                    )}
                  </td>
                  <td>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                      {p.status !== "approved" && (
                        <button
                          type="button"
                          className="upload-btn upload-btn--ok"
                          disabled={busy === p.id}
                          onClick={() => act(p.id, "approve")}
                        >
                          {busy === p.id
                            ? "Working…"
                            : p.kind === "mechanic"
                              ? "Approve & publish"
                              : "Approve"}
                        </button>
                      )}
                      {p.status === "pending" && (
                        <button
                          type="button"
                          className="upload-btn"
                          disabled={busy === p.id}
                          onClick={() => {
                            const note = window.prompt(
                              "Reason for rejection (optional, shown to the partner):",
                            );
                            act(p.id, "reject", note?.trim() || undefined);
                          }}
                        >
                          Reject
                        </button>
                      )}
                      {p.status === "approved" && p.kind === "mechanic" && (
                        <button
                          type="button"
                          className="upload-btn upload-btn--ok"
                          disabled={busy === p.id}
                          onClick={() => toggleSub(p)}
                        >
                          {busy === p.id
                            ? "Working…"
                            : directActive(p)
                              ? "Cancel Direct"
                              : "Activate Direct"}
                        </button>
                      )}
                      <button
                        type="button"
                        className="upload-btn upload-btn--danger"
                        disabled={busy === p.id}
                        onClick={() => remove(p.id, p.businessName)}
                      >
                        Delete
                      </button>
                    </div>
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
