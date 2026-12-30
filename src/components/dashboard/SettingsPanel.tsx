"use client";

import { FormEvent, useState } from "react";
import { useAgent } from "@/context/AgentContext";
import BandBackdropPanel from "./BandBackdropPanel";
import PageHead from "./ui/PageHead";
import Panel from "./ui/Panel";

export default function SettingsPanel() {
  const agent = useAgent();
  const [notifyResult, setNotifyResult] = useState<string>("");
  const [pwMsg, setPwMsg] = useState<string>("");
  const [pwMsgType, setPwMsgType] = useState<"ok" | "err">("ok");
  const [pwLoading, setPwLoading] = useState(false);

  async function testNotifications() {
    setNotifyResult("Sending…");
    const res = await fetch("/api/dashboard/notify-test", { method: "POST" });
    const json = await res.json();
    if (!res.ok) {
      setNotifyResult(json.error ?? "Failed");
      return;
    }
    setNotifyResult(
      `Email: ${json.email?.sent ? "sent" : json.email?.reason ?? "skipped"} · WhatsApp: ${json.whatsapp?.sent ? "sent" : json.whatsapp?.reason ?? "skipped"}`,
    );
  }

  async function handlePasswordChange(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPwMsg("");
    setPwLoading(true);
    const form = e.currentTarget;
    const data = new FormData(form);
    const currentPassword = String(data.get("currentPassword"));
    const newPassword = String(data.get("newPassword"));
    const confirmPassword = String(data.get("confirmPassword"));

    if (newPassword !== confirmPassword) {
      setPwMsg("New passwords do not match.");
      setPwMsgType("err");
      setPwLoading(false);
      return;
    }

    const res = await fetch("/api/dashboard/agents/password", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const json = await res.json();
    setPwLoading(false);
    if (!res.ok) {
      setPwMsg(json.error ?? "Failed to update password.");
      setPwMsgType("err");
      return;
    }
    setPwMsg("Password updated successfully.");
    setPwMsgType("ok");
    form.reset();
  }

  const roleLabel =
    agent?.role === "admin" ? "Administrator" : agent?.role === "ops_agent" ? "Operations" : "Sales Agent";

  return (
    <>
      <PageHead title="Settings" sub="Manage your account and notification preferences" />

      <div style={{ display: "grid", gap: "0.9rem", maxWidth: 680 }}>
        {/* Account info */}
        {agent && (
          <Panel title="Your account" className="dash-panel--pad">
            <div style={{ display: "grid", gap: "0.5rem", fontSize: "0.9rem" }}>
              <div>
                <span style={{ color: "#888" }}>Name: </span>
                <strong>{agent.name}</strong>
              </div>
              <div>
                <span style={{ color: "#888" }}>Email: </span>
                {agent.email}
              </div>
              <div>
                <span style={{ color: "#888" }}>Role: </span>
                <span className={`badge ${agent.role === "admin" ? "badge--qualified" : "badge--contacted"}`}>
                  {roleLabel}
                </span>
              </div>
            </div>
          </Panel>
        )}

        {/* Change password */}
        <Panel title="Change password" className="dash-panel--pad">
          <form onSubmit={handlePasswordChange} style={{ display: "grid", gap: "0.75rem", maxWidth: 360 }}>
          <input
            name="currentPassword"
            type="password"
            placeholder="Current password"
            required
            style={{
              background: "#0e0e0e",
              border: "1px solid #2a2a2a",
              color: "#f5f2ed",
              padding: "0.65rem 0.85rem",
              borderRadius: "6px",
              fontSize: "0.88rem",
            }}
          />
          <input
            name="newPassword"
            type="password"
            placeholder="New password (min 6 chars)"
            required
            minLength={6}
            style={{
              background: "#0e0e0e",
              border: "1px solid #2a2a2a",
              color: "#f5f2ed",
              padding: "0.65rem 0.85rem",
              borderRadius: "6px",
              fontSize: "0.88rem",
            }}
          />
          <input
            name="confirmPassword"
            type="password"
            placeholder="Confirm new password"
            required
            minLength={6}
            style={{
              background: "#0e0e0e",
              border: "1px solid #2a2a2a",
              color: "#f5f2ed",
              padding: "0.65rem 0.85rem",
              borderRadius: "6px",
              fontSize: "0.88rem",
            }}
          />
          <button type="submit" className="btn-primary" disabled={pwLoading}>
            {pwLoading ? "Updating…" : "Update password"}
          </button>
        </form>
        {pwMsg && (
          <p
            className={pwMsgType === "ok" ? "dashboard-msg" : "dashboard-error"}
            style={{ marginTop: "0.75rem" }}
          >
            {pwMsg}
          </p>
        )}
        </Panel>

        {/* Workload band backdrop photo: admin only */}
        {agent?.role === "admin" && <BandBackdropPanel />}

        {/* Notifications: admin only */}
        {agent?.role === "admin" && (
          <Panel title="Notification configuration" className="dash-panel--pad">
          <p style={{ color: "#888", fontSize: "0.85rem", marginBottom: "1rem" }}>
            Configure SMTP and WhatsApp in <code>.env.local</code>, then test alerts below.
          </p>
          <details className="settings-dev">
            <summary>Developer setup (advanced)</summary>
            <pre className="settings-pre">
{`SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your@email.com
SMTP_PASS=app-password
NOTIFY_EMAIL=sales@igniterv.co.ug

# WhatsApp option A: CallMeBot (free)
CALLMEBOT_API_KEY=your-key
NOTIFY_WHATSAPP=256772436362

# WhatsApp option B: Twilio
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886`}
            </pre>
          </details>
          <button type="button" className="btn-primary" onClick={testNotifications}>
            Send test notification
          </button>
          {notifyResult && <p className="dashboard-msg">{notifyResult}</p>}
          </Panel>
        )}
      </div>
    </>
  );
}
