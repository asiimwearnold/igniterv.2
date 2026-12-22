"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconLayoutGrid,
  IconKey,
  IconTag,
  IconTool,
  IconUser,
} from "@tabler/icons-react";
import { classifyRoute, type TabKey } from "@/lib/app-shell";
import { useScreenOverride } from "@/components/shell/screen-store";

const tabs: { key: TabKey; href: string; label: string; icon: typeof IconLayoutGrid }[] = [
  { key: "shop", href: "/marketplace", label: "Shop", icon: IconLayoutGrid },
  { key: "rent", href: "/rent", label: "Rent", icon: IconKey },
  { key: "parts", href: "/equipment", label: "Parts", icon: IconTool },
  { key: "sell", href: "/sell", label: "Sell", icon: IconTag },
  { key: "account", href: "/account", label: "Account", icon: IconUser },
];

/**
 * Bottom tab bar for phones (shown under 768px via mobile.css). Only the five
 * tab roots show it — every other screen is a pushed screen with an AppBar.
 */
export default function MobileTabBar() {
  const pathname = usePathname() ?? "/";
  const route = classifyRoute(pathname);
  const override = useScreenOverride();

  // Flows that hide the tab bar (e.g. Sell steps 2+) also drop its reserved
  // body padding.
  useEffect(() => {
    const root = document.documentElement;
    if (override?.hideTabBar) root.dataset.override = "no-tabbar";
    else delete root.dataset.override;
    return () => {
      delete root.dataset.override;
    };
  }, [override]);

  if (override?.hideTabBar) return null;
  if (route.kind !== "tab-root" || !route.tab) return null;

  const activeKey = route.tab;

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
