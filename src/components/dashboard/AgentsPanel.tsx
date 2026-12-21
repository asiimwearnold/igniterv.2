"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type AgentSafe = {
  id: string;
  name: string;
  email: string;
  role: string;
  phone?: string;
  active: boolean;
  createdAt: string;
};

export default function AgentsPanel() {
  const [agents, setAgents] = useState<AgentSafe[]>([]);
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState<"ok" | "err">("ok");
  const [deactivating, setDeactivating] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/agents");
    if (res.ok) setAgents(await res.json());
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/agents")
      .then((res) => (res.ok ? res.json() : []))
      .then((data: AgentSafe[]) => {
        if (active) setAgents(Array.isArray(data) ? data : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMsg("");
    const form = e.currentTarget;
    const data = new FormData(form);
    const res = await fetch("/api/dashboard/agents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: data.get("name"),
        email: data.get("email"),
        password: data.get("password"),
        role: data.get("role"),
        phone: data.get("phone") || undefined,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setMsg(json.error ?? "Failed to create agent.");
      setMsgType("err");
      return;
    }
    setMsg(`Agent "${json.name}" created successfully.`);
    setMsgType("ok");
    form.reset();
    load();
  }

  async function handleDeactivate(id: string, name: string) {
    if (!confirm(`Deactivate "${name}"? They will no longer be able to sign in.`)) return;
    setDeactivating(id);
    const res = await fetch(`/api/dashboard/agents?id=${id}`, { method: "DELETE" });
    setDeactivating(null);
    if (res.ok) {
      setMsg(`Agent "${name}" has been deactivated.`);
      setMsgType("ok");
      load();
    } else {
      const json = await res.json();
      setMsg(json.error ?? "Failed to deactivate.");
      setMsgType("err");
    }
  }

  return (
    <>
      <div className="dashboard-page-title">
        <h2>Sales Agents</h2>
        <p>Manage agent accounts — each agent signs in with their own email and password</p>
      </div>

      <div className="settings-card" style={{ marginBottom: "2rem" }}>
        <h3>Add new agent</h3>
        <form className="agent-create-form" onSubmit={handleCreate}>
          <input name="name" placeholder="Full name" required />
          <input name="email" type="email" placeholder="Email address" required />
          <input name="password" type="password" placeholder="Password (min 6 chars)" required minLength={6} />
          <select name="role" defaultValue="sales_agent">
            <option value="sales_agent">Sales Agent</option>
            <option value="ops_agent">Operations Agent</option>
            <option value="admin">Admin</option>
          </select>
          <input name="phone" placeholder="Phone (optional)" />
          <button type="submit" className="btn-primary">
            Add Agent
          </button>
        </form>
        {msg && (
          <p className={msgType === "ok" ? "dashboard-msg" : "dashboard-error"} style={{ marginTop: "0.75rem" }}>
            {msg}
          </p>
        )}
      </div>

      <div className="dashboard-table-wrap">
        {agents.length === 0 ? (
          <p className="dashboard-empty">No agents yet.</p>
        ) : (
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Phone</th>
                <th>Joined</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {agents.map((a) => (
                <tr key={a.id}>
                  <td>
                    <strong>{a.name}</strong>
                  </td>
                  <td>{a.email}</td>
                  <td>
                    <span className={`badge ${a.role === "admin" ? "badge--qualified" : "badge--contacted"}`}>
                      {a.role === "admin" ? "Admin" : a.role === "ops_agent" ? "Operations" : "Sales Agent"}
                    </span>
                  </td>
                  <td>{a.phone ?? "—"}</td>
                  <td>
                    {new Date(a.createdAt).toLocaleDateString("en-UG", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="dashboard-logout"
                      style={{ fontSize: "0.75rem", padding: "0.3rem 0.6rem" }}
                      disabled={deactivating === a.id}
                      onClick={() => handleDeactivate(a.id, a.name)}
                    >
                      {deactivating === a.id ? "…" : "Deactivate"}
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
