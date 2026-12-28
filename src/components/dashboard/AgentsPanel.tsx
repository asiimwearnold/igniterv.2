"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import KpiStrip from "./ui/KpiStrip";
import ListState from "./ui/ListState";
import PageHead from "./ui/PageHead";
import Panel from "./ui/Panel";

type AgentSafe = {
  id: string;
  name: string;
  email: string;
  role: string;
  phone?: string;
  active: boolean;
  createdAt: string;
};

type RoleFilter = "all" | "admin" | "ops_agent" | "sales_agent";

const ROLE_LABEL: Record<string, string> = {
  admin: "Admin",
  ops_agent: "Operations",
  sales_agent: "Sales Agent",
};

export default function AgentsPanel() {
  const [agents, setAgents] = useState<AgentSafe[]>([]);
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState<"ok" | "err">("ok");
  const [deactivating, setDeactivating] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/agents");
    if (res.ok) setAgents(await res.json());
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard/agents")
      .then((res) => {
        if (!res.ok) throw new Error("Could not load agents.");
        return res.json() as Promise<AgentSafe[]>;
      })
      .then((data) => {
        if (active) {
          setAgents(Array.isArray(data) ? data : []);
          setLoadError(null);
        }
      })
      .catch((e: unknown) => {
        if (active) setLoadError(e instanceof Error ? e.message : "Could not load agents.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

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

  const roleCount = (r: RoleFilter) =>
    r === "all" ? agents.length : agents.filter((a) => a.role === r).length;
  const filtered = roleFilter === "all" ? agents : agents.filter((a) => a.role === roleFilter);

  return (
    <>
      <PageHead
        title="Agents"
        sub="Manage agent accounts: each agent signs in with their own email and password"
      />

      <KpiStrip
        label="Filter agents"
        items={[
          { key: "all", label: "All agents", value: loading ? "—" : roleCount("all"), active: roleFilter === "all", onSelect: () => setRoleFilter("all") },
          { key: "admin", label: "Admins", value: loading ? "—" : roleCount("admin"), active: roleFilter === "admin", onSelect: () => setRoleFilter("admin") },
          { key: "ops_agent", label: "Operations", value: loading ? "—" : roleCount("ops_agent"), active: roleFilter === "ops_agent", onSelect: () => setRoleFilter("ops_agent") },
          { key: "sales_agent", label: "Sales agents", value: loading ? "—" : roleCount("sales_agent"), active: roleFilter === "sales_agent", onSelect: () => setRoleFilter("sales_agent") },
        ]}
      />

      <Panel title="Add new agent" className="dash-panel--pad">
        <form className="agent-create-form" onSubmit={handleCreate}>
          <input name="name" placeholder="Full name" required />
          <input name="email" type="email" placeholder="Email address" required />
          <input name="password" type="password" placeholder="Password (min 6 chars)" required minLength={6} />
          <select name="role" defaultValue="sales_agent" aria-label="Role">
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
      </Panel>

      <div style={{ height: "0.9rem" }} />

      <Panel title="Agent accounts" meta={loading ? "Loading…" : `${filtered.length} shown`}>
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
            message={agents.length === 0 ? "No agents yet." : "No agents match this filter."}
            action={
              roleFilter !== "all" ? (
                <button type="button" className="dash-linkbtn" onClick={() => setRoleFilter("all")}>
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
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Phone</th>
                  <th>Joined</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <span className="dash-cell__main dash-trunc" title={a.name}>
                        {a.name}
                      </span>
                    </td>
                    <td>
                      <span className="dash-cell__sub">{a.email}</span>
                    </td>
                    <td>
                      <span className={`badge ${a.role === "admin" ? "badge--qualified" : "badge--contacted"}`}>
                        {ROLE_LABEL[a.role] ?? a.role}
                      </span>
                    </td>
                    <td>{a.phone ?? "—"}</td>
                    <td>
                      <span className="dash-cell__sub">
                        {new Date(a.createdAt).toLocaleDateString("en-UG", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    </td>
                    <td className="dash-num">
                      <div className="dash-actions">
                        <button
                          type="button"
                          className="upload-btn"
                          disabled={deactivating === a.id}
                          onClick={() => handleDeactivate(a.id, a.name)}
                        >
                          {deactivating === a.id ? "…" : "Deactivate"}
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
