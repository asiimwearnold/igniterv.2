"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Agent = { id: string; name: string; email: string; role: string };

const nav = [
  { href: "/dashboard", label: "Leads", icon: "📋" },
  { href: "/dashboard/cars", label: "Inventory", icon: "🚗" },
  { href: "/dashboard/licenses", label: "Licenses", icon: "📄" },
  { href: "/dashboard/agents", label: "Agents", icon: "👥", adminOnly: true },
  { href: "/dashboard/settings", label: "Settings", icon: "⚙️" },
];

export default function DashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setAgent)
      .catch(() => router.push("/dashboard/login"));
  }, [router]);

  // Close sidebar on route change (mobile)
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/dashboard/login");
  }

  if (!agent) {
    return (
      <div className="dashboard-login">
        <p style={{ color: "#888" }}>Loading…</p>
      </div>
    );
  }

  const roleLabel =
    agent.role === "admin" ? "Administrator" : "Sales Agent";

  const visibleNav = nav.filter((n) => !n.adminOnly || agent.role === "admin");

  return (
    <div className="dashboard-shell">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="dashboard-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-hidden
        />
      )}

      <aside className={`dashboard-sidebar${sidebarOpen ? " dashboard-sidebar--open" : ""}`}>
        <div className="dashboard-sidebar-header">
          <h1>
            IGNITE <span>RV</span>
          </h1>
          <button
            type="button"
            className="dashboard-sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            ✕
          </button>
        </div>

        <div className="dashboard-agent-info">
          <div className="dashboard-agent-avatar" aria-hidden>
            {agent.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="dashboard-agent-name">{agent.name}</p>
            <p className="dashboard-agent-role">{roleLabel}</p>
          </div>
        </div>

        <nav className="dashboard-nav" aria-label="Dashboard navigation">
          {visibleNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={pathname === item.href ? "active" : ""}
            >
              <span className="nav-icon" aria-hidden>{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="dashboard-sidebar-footer">
          <Link href="/" className="dashboard-site-link">
            ← Back to website
          </Link>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <button
            type="button"
            className="dashboard-menu-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            ☰
          </button>
          <div className="dashboard-header-right">
            <span className="dashboard-header-user">
              {agent.name}
              <span className="dashboard-header-role-badge">
                {agent.role === "admin" ? "Admin" : "Agent"}
              </span>
            </span>
            <button type="button" className="dashboard-logout" onClick={logout}>
              Sign out
            </button>
          </div>
        </header>
        {children}
      </main>
    </div>
  );
}
