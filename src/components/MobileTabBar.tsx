"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconLayoutGrid,
  IconKey,
  IconTag,
  IconTool,
  IconUser,
} from "@tabler/icons-react";

const tabs = [
  { key: "shop", href: "/marketplace", label: "Shop", icon: IconLayoutGrid },
  { key: "rent", href: "/rent", label: "Rent", icon: IconKey },
  { key: "parts", href: "/equipment", label: "Parts", icon: IconTool },
  { key: "sell", href: "/sell", label: "Sell", icon: IconTag },
  { key: "account", href: "/account", label: "Account", icon: IconUser },
];

/** Bottom app navigation for phones (shown under 768px via mobile.css). */
export default function MobileTabBar() {
  const pathname = usePathname() ?? "/";

  // The staff dashboard has its own navigation. Public partner pages
  // (/partners, /partner/login) and the partner portal (which renders inside
  // SiteLayout) keep the bottom tab bar like every other site page.
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    return null;
  }

  const activeKey =
    pathname.startsWith("/marketplace") || pathname.startsWith("/listings")
      ? "shop"
      : pathname.startsWith("/rent")
        ? "rent"
        : pathname.startsWith("/equipment")
          ? "parts"
          : pathname.startsWith("/sell")
            ? "sell"
            : pathname.startsWith("/account") ||
                pathname.startsWith("/garage") ||
                pathname.startsWith("/login") ||
                pathname.startsWith("/register")
              ? "account"
              : "";

  return (
    <div className="mobile-tabbar" role="navigation" aria-label="Primary">
      {tabs.map((tab) => {
        const active = activeKey === tab.key;
        return (
          <Link
            key={tab.key}
            href={tab.href}
            className={`mobile-tabbar__item${active ? " is-active" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            <tab.icon size={22} stroke={active ? 2.1 : 1.7} aria-hidden />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
