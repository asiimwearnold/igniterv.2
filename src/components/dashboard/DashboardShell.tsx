"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { AgentProvider, useAgent } from "@/context/AgentContext";
import type { AgentRole } from "@/lib/types";
import NotificationBell from "./NotificationBell";
import DashboardPhoneTables from "./DashboardPhoneTables";

type NavItem = { href: string; label: string; icon: string; roles: AgentRole[] };

const ALL_ROLES: AgentRole[] = ["admin", "sales_agent", "ops_agent"];
const OPS_ROLES: AgentRole[] = ["admin", "ops_agent"];
const SALES_ROLES: AgentRole[] = ["admin", "sales_agent"];

const nav: NavItem[] = [
  { href: "/dashboard", label: "Leads", icon: "📋", roles: SALES_ROLES },
  { href: "/dashboard/customers", label: "Customers", icon: "📞", roles: ALL_ROLES },
  { href: "/dashboard/bookings", label: "Bookings", icon: "📅", roles: OPS_ROLES },
  { href: "/dashboard/orders", label: "Orders", icon: "📦", roles: OPS_ROLES },
  { href: "/dashboard/payments", label: "Payments", icon: "💳", roles: OPS_ROLES },
  { href: "/dashboard/payouts", label: "Payouts", icon: "🏦", roles: OPS_ROLES },
  { href: "/dashboard/cars", label: "Inventory", icon: "🚗", roles: ALL_ROLES },
  { href: "/dashboard/equipment", label: "Equipment", icon: "🧰", roles: ALL_ROLES },
  { href: "/dashboard/mechanics", label: "Mechanics", icon: "🔧", roles: OPS_ROLES },
  { href: "/dashboard/hosts", label: "Hosts", icon: "🔑", roles: OPS_ROLES },
  { href: "/dashboard/providers", label: "Partners", icon: "🤝", roles: OPS_ROLES },
  { href: "/dashboard/sell-requests", label: "Sell requests", icon: "🏷️", roles: OPS_ROLES },
  { href: "/dashboard/licenses", label: "Licenses", icon: "📄", roles: ALL_ROLES },
  { href: "/dashboard/students", label: "Students", icon: "🎓", roles: OPS_ROLES },
  { href: "/dashboard/agents", label: "Agents", icon: "👥", roles: ["admin"] },
  { href: "/dashboard/calls", label: "Call log", icon: "☎️", roles: ["admin"] },
  { href: "/dashboard/audit", label: "Audit", icon: "🧾", roles: ["admin"] },
  { href: "/dashboard/settings", label: "Settings", icon: "⚙️", roles: ALL_ROLES },
];

const ROLE_LABELS: Record<AgentRole, string> = {
  admin: "Administrator",
  sales_agent: "Sales Agent",
  ops_agent: "Operations",
};

const ROLE_BADGES: Record<AgentRole, string> = {
  admin: "Admin",
  sales_agent: "Agent",
  ops_agent: "Ops",
};

export default function DashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AgentProvider>
      <DashboardShellContent>{children}</DashboardShellContent>
    </AgentProvider>
  );
}

function DashboardShellContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const agent = useAgent();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const sidebarOpen = openPath === pathname;
  function setSidebarOpen(next: boolean) {
    setOpenPath(next ? pathname : null);
  }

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

  const role = agent.role as AgentRole;
  const roleLabel = ROLE_LABELS[role] ?? agent.role;
  const roleBadge = ROLE_BADGES[role] ?? "Agent";
  const visibleNav = nav.filter((item) => item.roles.includes(role));

  return (
    <div className="dashboard-shell">
      {/* Phones: turn data tables into stacked cards (labels from headers) */}
      <DashboardPhoneTables />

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
            <NotificationBell />
            <span className="dashboard-header-user">
              {agent.name}
              <span className="dashboard-header-role-badge">{roleBadge}</span>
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
