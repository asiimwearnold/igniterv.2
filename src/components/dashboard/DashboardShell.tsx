"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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
  IconLayoutKanban,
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
import type { Workload, WorkloadQueueCounts } from "@/lib/workload";
import type { BandBackdropView } from "@/lib/band-events";
import NotificationBell from "./NotificationBell";
import WorkloadChip from "./WorkloadChip";
import WorkloadBand from "./WorkloadBand";
import DashboardPhoneTables from "./DashboardPhoneTables";

type NavItem = { href: string; label: string; icon: typeof IconCar; cap: Capability | null; group: string };

const nav: NavItem[] = [
  { href: "/dashboard", label: "Today", icon: IconLayoutDashboard, cap: null, group: "Overview" },
  { href: "/dashboard/board", label: "Board", icon: IconLayoutKanban, cap: null, group: "Overview" },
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
const NAV_GROUP_ORDER = ["Overview", "Marketplace", "People", "School", "Money", "System"];

type TodayCounters = WorkloadQueueCounts;

/** Which Today counter badges which nav row (same pairing TodayPanel uses). */
const BADGE_COUNTER: Record<string, keyof TodayCounters> = {
  "/dashboard/leads": "awaitingContact",
  "/dashboard/sell-requests": "pendingReviews",
  "/dashboard/bookings": "bookingsToConfirm",
  "/dashboard/licenses": "licensesInProgress",
};

function isActive(href: string, pathname: string): boolean {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}
const TAB_HREFS = new Set([
  "/dashboard",
  "/dashboard/board",
  "/dashboard/leads",
  "/dashboard/bookings",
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
  { href: "/dashboard/board", label: "Board", icon: IconLayoutKanban, cap: null },
  { href: "/dashboard/leads", label: "Leads", icon: IconClipboardList, cap: "leads:view" },
  { href: "/dashboard/bookings", label: "Bookings", icon: IconCalendarEvent, cap: "bookings:view" },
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
  initialTheme,
  initialBackdrop,
}: {
  children: React.ReactNode;
  /** Stored gauge theme slug for the signed-in agent, read by the layout. */
  initialTheme?: string;
  /** Shared band backdrop photo (URL + crop focus), read by the layout (null when none). */
  initialBackdrop?: BandBackdropView | null;
}) {
  const pathname = usePathname();
  if (pathname === "/dashboard/login") {
    return <>{children}</>;
  }
  return (
    <AgentProvider>
      <DashboardShellContent initialTheme={initialTheme} initialBackdrop={initialBackdrop}>
        {children}
      </DashboardShellContent>
    </AgentProvider>
  );
}

function DashboardShellContent({
  children,
  initialTheme,
  initialBackdrop,
}: {
  children: React.ReactNode;
  initialTheme?: string;
  initialBackdrop?: BandBackdropView | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const agent = useAgent();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [counters, setCounters] = useState<TodayCounters | null>(null);
  const [workload, setWorkload] = useState<Workload | null>(null);
  const sidebarOpen = openPath === pathname;
  function setSidebarOpen(next: boolean) {
    setOpenPath(next ? pathname : null);
  }

  // One fetch per navigation: the sidebar badges show where work is waiting and
  // the header gauge reads the same payload. It re-reads every minute so a desk
  // left open sees the needle move.
  useEffect(() => {
    let active = true;
    function load() {
      fetch("/api/dashboard/today")
        .then((res) => (res.ok ? res.json() : null))
        .then((json: { counters?: TodayCounters; workload?: Workload } | null) => {
          if (!active) return;
          if (json?.counters) setCounters(json.counters);
          if (json?.workload) setWorkload(json.workload);
        })
        .catch(() => {});
    }
    load();
    const timer = window.setInterval(load, 60000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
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

  const role = agent.role as AgentRole;
  const roleLabel = ROLE_LABELS[role] ?? agent.role;
  const roleBadge = ROLE_BADGES[role] ?? "Agent";
  const visibleNav = nav.filter((item) => canCapability(role, item.cap));
  const tabs = TABS.filter((t) => canCapability(role, t.cap));
  const moreGroups = MORE_GROUP_ORDER.map((group) => ({
    title: group,
    items: visibleNav.filter((n) => n.group === group && !TAB_HREFS.has(n.href)),
  })).filter((g) => g.items.length > 0);

  const activeLabel = nav.find((n) => isActive(n.href, pathname))?.label ?? "Dashboard";
  const sidebarNav = visibleNav.filter((item) => item.href !== "/dashboard/settings");
  const sidebarGroups = NAV_GROUP_ORDER.map((group) => ({
    title: group,
    items: sidebarNav.filter((item) => item.group === group),
  })).filter((g) => g.items.length > 0);
  const settingsItem = visibleNav.find((item) => item.href === "/dashboard/settings");

  function renderNavLink(item: NavItem) {
    const Icon = item.icon;
    const active = isActive(item.href, pathname);
    const counterKey = BADGE_COUNTER[item.href];
    const count = counterKey && counters ? (counters[counterKey] ?? 0) : 0;
    return (
      <Link
        key={item.href}
        href={item.href}
        className={active ? "active" : ""}
        aria-current={active ? "page" : undefined}
        aria-label={count > 0 ? `${item.label}, ${count} waiting` : undefined}
      >
        <span className="nav-icon" aria-hidden>
          <Icon size={17} stroke={1.8} />
        </span>
        <span className="nav-label">{item.label}</span>
        {count > 0 && (
          <span className="nav-badge" aria-hidden>
            {count}
          </span>
        )}
      </Link>
    );
  }

  return (
    <div className="dashboard-shell">
      {/* Phones: turn data tables into stacked cards (labels from headers) */}
      <DashboardPhoneTables />

      <a className="dashboard-skip" href="#dashboard-content">
        Skip to content
      </a>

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
          <span className="dashboard-logo">
            IGNITE <span>RV</span>
          </span>
          <button
            type="button"
            className="dashboard-sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            ✕
          </button>
        </div>

        <div className="dashboard-id">
          <div className="dashboard-agent-avatar" aria-hidden>
            {agent.name.charAt(0).toUpperCase()}
          </div>
          <div className="dashboard-id__text">
            <p className="dashboard-agent-name">{agent.name}</p>
            <p className="dashboard-agent-role">{roleLabel}</p>
          </div>
        </div>

        <nav className="dashboard-nav" aria-label="Dashboard navigation">
          {sidebarGroups.map((group) => (
            <div key={group.title} className="dashboard-nav-group">
              <p className="dashboard-nav-group__title">{group.title}</p>
              {group.items.map((item) => renderNavLink(item))}
            </div>
          ))}
        </nav>

        <div className="dashboard-sidebar-footer">
          {settingsItem && (
            <Link
              href={settingsItem.href}
              className={`dashboard-foot-link${isActive(settingsItem.href, pathname) ? " active" : ""}`}
              aria-current={isActive(settingsItem.href, pathname) ? "page" : undefined}
            >
              <span className="nav-icon" aria-hidden>
                <IconSettings size={17} stroke={1.8} />
              </span>
              <span className="nav-label">Settings</span>
            </Link>
          )}
          <Link href="/" className="dashboard-site-link">
            ← View website
          </Link>
          <button type="button" className="dashboard-logout" onClick={logout}>
            Sign out
          </button>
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
            <span className="dashboard-appbar-title">{activeLabel}</span>
            <nav className="dashboard-crumbs" aria-label="Breadcrumb">
              <Link href="/dashboard">Dashboard</Link>
              <span aria-hidden="true">/</span>
              <span className="dashboard-crumbs__current">{activeLabel}</span>
            </nav>
          </div>
          <div className="dashboard-header-right">
            <WorkloadChip workload={workload} />
            <NotificationBell />
            <span className="dashboard-header-user">
              {agent.name}
              <span className="dashboard-header-role-badge">{roleBadge}</span>
            </span>
          </div>
        </header>
        <div id="dashboard-content" className="dashboard-content" tabIndex={-1}>
          {/* Workload band: the stage between the app bar and the page head.
              It lives inside the content column so it lines up with the panels
              below, and it reads the same payload the header chip uses. */}
          <WorkloadBand
            workload={workload}
            initialTheme={initialTheme}
            initialBackdrop={initialBackdrop}
          />
          {children}
        </div>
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
              className={`dashboard-tabbar__item${isActive(t.href ?? "/dashboard", pathname) ? " is-active" : ""}`}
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
