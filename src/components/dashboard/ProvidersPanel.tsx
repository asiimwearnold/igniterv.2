"use client";

import Link from "next/link";
import PhoneContact from "./PhoneContact";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { SafeProvider } from "@/lib/providers-store";
import {
  providerKindLabels,
  providerStatusLabels,
  type ProviderStatus,
} from "@/lib/types";
import { formatUGX } from "@/lib/pricing";
import KpiStrip from "./ui/KpiStrip";
import ListState from "./ui/ListState";
import PageHead from "./ui/PageHead";
import Panel from "./ui/Panel";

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
  const [filter, setFilter] = useState<ProviderStatus | "all">("all");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/providers");
    if (res.ok) setProviders(await res.json());
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/providers")
      .then((res) => {
        if (!res.ok) throw new Error("Could not load partner accounts.");
        return res.json() as Promise<SafeProvider[]>;
      })
      .then((data) => {
        if (active) {
          setProviders(Array.isArray(data) ? data : []);
          setLoadError(null);
        }
      })
      .catch((e: unknown) => {
        if (active) setLoadError(e instanceof Error ? e.message : "Could not load partner accounts.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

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
            ? "Partner approved: their garage is now live in the mechanics directory."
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

  const filtered =
    filter === "all" ? providers : providers.filter((p) => p.status === filter);
  const statusCount = (s: ProviderStatus | "all") =>
    s === "all" ? providers.length : providers.filter((p) => p.status === s).length;

  return (
    <>
      <PageHead
        title="Partners"
        sub="Mechanics, equipment resellers and driving instructors: approve to verify them and publish mechanics to the public directory"
      />

      <KpiStrip
        label="Filter partners"
        items={[
          { key: "all", label: "All partners", value: statusCount("all"), active: filter === "all", onSelect: () => setFilter("all") },
          { key: "pending", label: "Pending review", value: stats.pending, active: filter === "pending", onSelect: () => setFilter("pending") },
          { key: "approved", label: "Approved partners", value: stats.approved, active: filter === "approved", onSelect: () => setFilter("approved") },
          { key: "rejected", label: "Rejected", value: stats.rejected, active: filter === "rejected", onSelect: () => setFilter("rejected") },
        ]}
      />

      {msg && (
        <p
          className={msgType === "ok" ? "dashboard-msg" : "dashboard-error"}
          style={{ marginBottom: "1rem", marginTop: 0 }}
        >
          {msg}
        </p>
      )}

      <Panel
        title="Partners"
        meta={
          loading
            ? "Loading…"
            : `${filtered.length} shown · ${stats.mechanics} live mechanic listings`
        }
      >
        {loading ? (
          <ListState kind="loading" rows={4} />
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
              providers.length === 0
                ? "No partner accounts yet. Mechanics, equipment resellers and driving instructors sign up from the /partners page."
                : "No partners match this filter."
            }
            action={
              filter !== "all" ? (
                <button type="button" className="dash-linkbtn" onClick={() => setFilter("all")}>
                  Clear filter
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="dashboard-table-wrap">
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
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td>
                    <span className="dash-cell__sub">
                      {new Date(p.createdAt).toLocaleDateString("en-UG", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </td>
                  <td>
                    <div className="dash-cell">
                      <span className="dash-cell__main dash-trunc" title={p.businessName}>
                        {p.businessName}
                      </span>
                      <span
                        className="dash-cell__sub dash-trunc"
                        title={[p.contactName, p.phone, p.location].filter(Boolean).join(" · ")}
                      >
                        {p.contactName} · <PhoneContact phone={p.phone} name={p.contactName} /> ·{" "}
                        {p.location}
                      </span>
                      <a href={`mailto:${p.email}`} className="dash-cell__sub dash-trunc">
                        {p.email}
                      </a>
                    </div>
                  </td>
                  <td>
                    <div className="dash-cell">
                      <div className="dash-line">
                        <span className="badge badge--pending">
                          {providerKindLabels[p.kind]}
                        </span>
                        {p.priceFrom ? (
                          <span className="dash-cell__sub">From {formatUGX(p.priceFrom)}</span>
                        ) : null}
                      </div>
                      <span
                        className="dash-cell__sub dash-trunc"
                        title={[p.services.join(" · "), p.description ?? ""]
                          .filter(Boolean)
                          .join("\n")}
                      >
                        {p.services.join(" · ")}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div className="dash-status">
                      <span className={`badge badge--${p.status}`}>
                        {providerStatusLabels[p.status]}
                      </span>
                      {p.kind === "mechanic" && p.status === "approved" && (
                        <span
                          className="dash-cell__sub"
                          style={{ color: directActive(p) ? "#7ee2a0" : "#888" }}
                        >
                          {directActive(p) ? "Direct contact active" : "Direct contact off"}
                        </span>
                      )}
                      {p.publishedId && (
                        <Link href="/mechanics" className="service-link">
                          Directory →
                        </Link>
                      )}
                    </div>
                  </td>
                  <td>
                    <div className="dash-actions">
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
          </div>
        )}
      </Panel>
    </>
  );
}
