"use client";

import Link from "next/link";
import PhoneContact from "./PhoneContact";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import type { SellRequest } from "@/lib/types";
import { sellPaymentOptionLabels, sellRequestStatusLabels } from "@/lib/types";
import { formatRate, formatUGX } from "@/lib/pricing";
import { listingHref } from "@/lib/slug";
import {
  INSPECTION_STANDARD,
  evaluateInspection,
} from "@/lib/inspection-standard";
import InspectionFields, {
  inspectionInputFromForm,
} from "./InspectionFields";

export default function SellRequestsPanel() {
  const [requests, setRequests] = useState<SellRequest[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState<"ok" | "err">("ok");
  const [inspecting, setInspecting] = useState<SellRequest | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/sell-requests");
    if (res.ok) setRequests(await res.json());
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/sell-requests")
      .then((res) => (res.ok ? res.json() : []))
      .then((data: SellRequest[]) => {
        if (active) setRequests(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function act(
    id: string,
    action: "publish" | "reject" | "unpublish" | "close",
  ) {
    setBusy(id);
    setMsg("");
    const res = await fetch("/api/dashboard/sell-requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (res.ok) {
      setMsg(
        action === "publish"
          ? "Listing approved and published to the marketplace."
          : action === "unpublish"
            ? "Listing unpublished — it is no longer visible on the marketplace."
            : action === "close"
              ? "Swap request marked handled."
              : "Sell request rejected.",
      );
      setMsgType("ok");
      load();
    } else {
      setMsg(json.error ?? "Action failed.");
      setMsgType("err");
    }
  }

  async function publishWithInspection(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!inspecting) return;
    const data = new FormData(e.currentTarget);
    const inspection = inspectionInputFromForm(data);
    setBusy(inspecting.id);
    setMsg("");
    const res = await fetch("/api/dashboard/sell-requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: inspecting.id, action: "publish", inspection }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (res.ok) {
      setMsg(
        `Listing passed inspection (${json.evaluation?.score ?? "—"}/100) and was published to the marketplace.`,
      );
      setMsgType("ok");
      setInspecting(null);
      load();
    } else {
      setMsg(json.error ?? "Action failed.");
      setMsgType("err");
    }
  }

  async function remove(id: string, name: string) {
    if (!confirm(`Delete the sell request for "${name}"? This cannot be undone.`)) {
      return;
    }
    setBusy(id);
    const res = await fetch(`/api/dashboard/sell-requests?id=${id}`, {
      method: "DELETE",
    });
    setBusy(null);
    if (res.ok) {
      setMsg("Sell request deleted.");
      setMsgType("ok");
      load();
    } else {
      setMsg("Delete failed.");
      setMsgType("err");
    }
  }

  const stats = useMemo(
    () => ({
      pending: requests.filter((r) => r.status === "pending").length,
      published: requests.filter((r) => r.status === "published").length,
      rejected: requests.filter((r) => r.status === "rejected").length,
    }),
    [requests],
  );

  return (
    <>
      <div className="dashboard-page-title">
        <h2>Sell Requests</h2>
        <p>
          Review community submissions — approve to publish them straight to the
          marketplace
        </p>
      </div>

      <div className="dashboard-stats">
        <div className="stat-card">
          <div className="stat-value">{stats.pending}</div>
          <div className="stat-title">Pending review</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.published}</div>
          <div className="stat-title">Published</div>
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

      {inspecting && (
        <div className="cars-edit-drawer">
          <div className="cars-edit-drawer__header">
            <h3>Inspection before publishing — {inspecting.name}</h3>
            <button
              type="button"
              className="dashboard-logout"
              onClick={() => setInspecting(null)}
            >
              Cancel
            </button>
          </div>
          <p
            style={{
              color: "#888",
              fontSize: "0.82rem",
              margin: "0 0 0.75rem",
              maxWidth: 720,
            }}
          >
            Seller: {inspecting.sellerName} · {inspecting.condition}
            {inspecting.year ? ` · ${inspecting.year}` : ""}. A seller-submitted car
            can only be published when the checklist meets the Ignite RV standard
            (at least {INSPECTION_STANDARD.minScore}/100 and every critical check
            passing).
          </p>
          <form onSubmit={publishWithInspection} className="cars-edit-form">
            <div className="cars-edit-grid">
              <InspectionFields key={inspecting.id} />
            </div>
            <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem" }}>
              <button
                type="submit"
                className="btn-primary"
                disabled={busy === inspecting.id}
              >
                {busy === inspecting.id ? "Publishing…" : "Publish listing"}
              </button>
              <button
                type="button"
                className="dashboard-logout"
                onClick={() => setInspecting(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="dashboard-table-wrap">
        {requests.length === 0 ? (
          <p className="dashboard-empty">
            No sell requests yet. Submissions from the /sell page appear here.
          </p>
        ) : (
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Submitted</th>
                <th>Seller</th>
                <th>Item</th>
                <th>Asking price</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id}>
                  <td>
                    {new Date(r.createdAt).toLocaleDateString("en-UG", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td>
                    <strong>{r.sellerName}</strong>
                    <div style={{ color: "#888", fontSize: "0.8rem" }}>
                      <PhoneContact phone={r.phone} name={r.sellerName} />
                      {r.email ? ` · ${r.email}` : ""}
                    </div>
                  </td>
                  <td>
                    <strong>{r.name}</strong>
                    <div style={{ color: "#888", fontSize: "0.8rem" }}>
                      {r.kind === "car" ? "Car" : r.kind === "swap" ? "Car swap" : "Parts"} · {r.category} ·{" "}
                      {r.condition}
                      {r.year ? ` · ${r.year}` : ""}
                      {r.kind === "equipment" && (r.vehicleMake || r.vehicleModel)
                        ? ` · Fits ${[r.vehicleMake, r.vehicleModel].filter(Boolean).join(" ")}`
                        : ""}
                      {r.kind === "equipment" && r.yearFrom
                        ? ` (${r.yearFrom}${r.yearTo ? `–${r.yearTo}` : "+"})`
                        : ""}
                    </div>
                    {r.openToRent && r.dailyRate && (
                      <div style={{ color: "#7ee2a0", fontSize: "0.78rem" }}>
                        Open to rent: {formatRate(r.dailyRate)}
                      </div>
                    )}
                    {r.kind === "swap" && r.swapFor && (
                      <div style={{ color: "#f0b429", fontSize: "0.78rem" }}>
                        Swap for: {r.swapFor}
                        {r.swapBudget ? ` · plus ${formatUGX(r.swapBudget)} on top` : ""}
                      </div>
                    )}
                    {r.paymentOptions && r.paymentOptions.length > 0 && (
                      <div style={{ color: "#bbb", fontSize: "0.78rem" }}>
                        Payment:{" "}
                        {r.paymentOptions
                          .map((p) => sellPaymentOptionLabels[p] ?? p)
                          .join(", ")}
                      </div>
                    )}
                    {r.description && (
                      <div style={{ color: "#777", fontSize: "0.78rem", maxWidth: 260 }}>
                        {r.description}
                      </div>
                    )}
                  </td>
                  <td>
                    <strong>{r.price}</strong>
                  </td>
                  <td>
                    <span className={`badge badge--${r.status}`}>
                      {sellRequestStatusLabels[r.status]}
                    </span>
                    {r.inspection && (
                      <div
                        style={{
                          color: evaluateInspection(r.inspection).ok
                            ? "#7ee2a0"
                            : "#f0b429",
                          fontSize: "0.76rem",
                          marginTop: "0.25rem",
                        }}
                      >
                        Inspection {evaluateInspection(r.inspection).score}/100
                      </div>
                    )}
                    {r.status === "published" && r.publishedId && (
                      <div style={{ marginTop: "0.35rem" }}>
                        <Link
                          href={listingHref(r.name, r.publishedId)}
                          className="service-link"
                          style={{ fontSize: "0.78rem" }}
                        >
                          View listing →
                        </Link>
                      </div>
                    )}
                  </td>
                  <td>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                      {r.status !== "published" && r.kind !== "swap" && (
                        <button
                          type="button"
                          className="upload-btn upload-btn--ok"
                          disabled={busy === r.id}
                          onClick={() => {
                            setMsg("");
                            if (r.kind === "car") setInspecting(r);
                            else act(r.id, "publish");
                          }}
                        >
                          {busy === r.id
                            ? "Working…"
                            : r.kind === "car"
                              ? "Inspect & publish"
                              : "Approve & publish"}
                        </button>
                      )}
                      {r.kind === "swap" && r.status === "pending" && (
                        <button
                          type="button"
                          className="upload-btn upload-btn--ok"
                          disabled={busy === r.id}
                          onClick={() => act(r.id, "close")}
                        >
                          {busy === r.id ? "Working…" : "Mark handled"}
                        </button>
                      )}
                      {r.status === "published" && (
                        <button
                          type="button"
                          className="upload-btn"
                          disabled={busy === r.id}
                          onClick={() => act(r.id, "unpublish")}
                        >
                          Unpublish
                        </button>
                      )}
                      {r.status === "pending" && (
                        <button
                          type="button"
                          className="upload-btn"
                          disabled={busy === r.id}
                          onClick={() => act(r.id, "reject")}
                        >
                          Reject
                        </button>
                      )}
                      <button
                        type="button"
                        className="upload-btn upload-btn--danger"
                        disabled={busy === r.id}
                        onClick={() => remove(r.id, r.name)}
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
