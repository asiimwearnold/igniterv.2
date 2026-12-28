"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  IconArrowLeft,
  IconBuildingBank,
  IconCalendarEvent,
  IconCar,
  IconClipboardList,
  IconCreditCard,
  IconDots,
  IconKey,
  IconLayoutDashboard,
  IconLicense,
  IconLogout,
  IconPackage,
  IconPhone,
  IconPhoneCall,
  IconReceipt,
  IconSchool,
  IconSettings,
  IconTag,
  IconTool,
  IconTrophy,
  IconUsers,
  IconUsersGroup,
  IconEngine,
} from "@tabler/icons-react";
import { AgentProvider, useAgent } from "@/context/AgentContext";
import type { AgentRole } from "@/lib/types";
import { canCapability, type Capability } from "@/lib/permissions";
import BottomSheet, { markSheetNavigation } from "@/components/shell/BottomSheet";
import NotificationBell from "./NotificationBell";
import DashboardPhoneTables from "./DashboardPhoneTables";

type NavItem = { href: string; label: string; icon: typeof IconCar; cap: Capability | null; group: string };

const nav: NavItem[] = [
  { href: "/dashboard", label: "Today", icon: IconLayoutDashboard, cap: null, group: "Overview" },
  { href: "/dashboard/leads", label: "Leads", icon: IconClipboardList, cap: "leads:view", group: "Overview" },
  { href: "/dashboard/bookings", label: "Bookings", icon: IconCalendarEvent, cap: "bookings:view", group: "Overview" },
  { href: "/dashboard/cars", label: "Inventory", icon: IconCar, cap: "inventory:view", group: "Marketplace" },
  { href: "/dashboard/equipment", label: "Equipment", icon: IconTool, cap: "equipment:view", group: "Marketplace" },
  { href: "/dashboard/sell-requests", label: "Sell requests", icon: IconTag, cap: "sell_requests:view", group: "Marketplace" },
  { href: "/dashboard/orders", label: "Orders", icon: IconPackage, cap: "orders:view", group: "Marketplace" },
  { href: "/dashboard/customers", label: "Customers", icon: IconPhone, cap: "customers:view", group: "People" },
  { href: "/dashboard/mechanics", label: "Mechanics", icon: IconEngine, cap: "partners:view", group: "People" },
  { href: "/dashboard/hosts", label: "Hosts", icon: IconKey, cap: "hosts:view", group: "People" },
  { href: "/dashboard/providers", label: "Partners", icon: IconUsersGroup, cap: "partners:view", group: "People" },
  { href: "/dashboard/agents", label: "Agents", icon: IconUsers, cap: "agents:view", group: "People" },
  { href: "/dashboard/students", label: "Students", icon: IconSchool, cap: "students:view", group: "School" },
  { href: "/dashboard/competitions", label: "Competitions", icon: IconTrophy, cap: "students:view", group: "School" },
  { href: "/dashboard/licenses", label: "Licenses", icon: IconLicense, cap: "licences:view", group: "School" },
  { href: "/dashboard/payments", label: "Payments", icon: IconCreditCard, cap: "payments:view", group: "Money" },
  { href: "/dashboard/payouts", label: "Payouts", icon: IconBuildingBank, cap: "payouts:view", group: "Money" },
  { href: "/dashboard/calls", label: "Call log", icon: IconPhoneCall, cap: "calls:view", group: "System" },
  { href: "/dashboard/audit", label: "Audit", icon: IconReceipt, cap: "audit:view", group: "System" },
  { href: "/dashboard/settings", label: "Settings", icon: IconSettings, cap: null, group: "System" },
];

const MORE_GROUP_ORDER = ["School", "People", "Money", "Marketplace", "System"];
const TAB_HREFS = new Set([
  "/dashboard",
  "/dashboard/leads",
  "/dashboard/bookings",
  "/dashboard/cars",
]);

type TabDef = {
  href?: string;
  label: string;
  icon: typeof IconCar;
  cap: Capability | null;
  more?: boolean;
};

const TABS: TabDef[] = [
  { href: "/dashboard", label: "Today", icon: IconLayoutDashboard, cap: null },
  { href: "/dashboard/leads", label: "Leads", icon: IconClipboardList, cap: "leads:view" },
  { href: "/dashboard/bookings", label: "Bookings", icon: IconCalendarEvent, cap: "bookings:view" },
  { href: "/dashboard/cars", label: "Listings", icon: IconCar, cap: "inventory:view" },
  { label: "More", icon: IconDots, cap: null, more: true },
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
  const pathname = usePathname();
  if (pathname === "/dashboard/login") {
    return <>{children}</>;
  }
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
  const [moreOpen, setMoreOpen] = useState(false);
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
  const visibleNav = nav.filter((item) => canCapability(role, item.cap));
  const tabs = TABS.filter((t) => canCapability(role, t.cap));
  const moreGroups = MORE_GROUP_ORDER.map((group) => ({
    title: group,
    items: visibleNav.filter((n) => n.group === group && !TAB_HREFS.has(n.href)),
  })).filter((g) => g.items.length > 0);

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
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={pathname === item.href ? "active" : ""}
              >
                <span className="nav-icon" aria-hidden>
                  <Icon size={17} stroke={1.8} />
                </span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="dashboard-sidebar-footer">
          <Link href="/" className="dashboard-site-link">
            ← Back to website
          </Link>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div className="dashboard-appbar-left">
            {pathname !== "/dashboard" && (
              <button
                type="button"
                className="dashboard-back-btn"
                onClick={() => router.back()}
                aria-label="Go back"
              >
                <IconArrowLeft size={20} stroke={1.8} aria-hidden />
              </button>
            )}
            <h1 className="dashboard-appbar-title">
              {nav.find((n) => n.href === pathname)?.label ?? "Dashboard"}
            </h1>
          </div>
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

      {/* Phones: bottom tab bar (Today · Leads · Bookings · Listings · More) */}
      <nav className="dashboard-tabbar" aria-label="Dashboard tabs">
        {tabs.map((t) =>
          t.more ? (
            <button
              key="more"
              type="button"
              className="dashboard-tabbar__item"
              onClick={() => setMoreOpen(true)}
            >
              <t.icon size={20} stroke={1.8} aria-hidden />
              <span>{t.label}</span>
            </button>
          ) : (
            <Link
              key={t.href}
              href={t.href ?? "/dashboard"}
              className={`dashboard-tabbar__item${pathname === t.href ? " is-active" : ""}`}
            >
              <t.icon size={20} stroke={1.8} aria-hidden />
              <span>{t.label}</span>
            </Link>
          ),
        )}
      </nav>

      {/* Phones: "More" sheet: grouped nav + sign out */}
      <BottomSheet open={moreOpen} onClose={() => setMoreOpen(false)} title="More" label="More dashboard sections">
        <div className="more-groups">
          {moreGroups.map((group) => (
            <div key={group.title} className="more-group">
              <h4 className="more-group__title">{group.title}</h4>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    replace
                    className="more-row"
                    onClick={() => {
                      markSheetNavigation();
                      setMoreOpen(false);
                    }}
                  >
                    <Icon size={18} stroke={1.8} aria-hidden />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
          <button type="button" className="more-row more-row--logout" onClick={logout}>
            <IconLogout size={18} aria-hidden /> Sign out
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
