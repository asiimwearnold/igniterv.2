import Link from "next/link";
import {
  IconCar,
  IconCoin,
  IconEngine,
  IconKey,
  IconLayoutGrid,
  IconMotorbike,
  IconTag,
  IconTool,
  IconUser,
  IconUsers,
} from "@tabler/icons-react";

export const departments = [
  {
    key: "marketplace",
    href: "/marketplace",
    label: "All listings",
    icon: IconLayoutGrid,
  },
  { key: "buy", href: "/marketplace?mode=buy", label: "Buy cars", icon: IconCar },
  { key: "rent", href: "/rent", label: "Rent a car", icon: IconKey },
  { key: "bikes", href: "/bikes", label: "Bikes & motorcycles", icon: IconMotorbike },
  { key: "equipment", href: "/equipment", label: "Car parts & accessories", icon: IconTool },
  { key: "mechanics", href: "/mechanics", label: "Mechanics", icon: IconEngine },
  { key: "hosts", href: "/hosts", label: "Rent out your car", icon: IconCoin },
  { key: "sell", href: "/sell", label: "Sell your car", icon: IconTag },
  { key: "partners", href: "/partners", label: "For partners", icon: IconUsers },
  { key: "account", href: "/account", label: "My Account", icon: IconUser },
];

/** "Explore" block: the site's department links, rendered inside a sidebar. */
export default function SidebarExplore({ active }: { active?: string }) {
  return (
    <details className="mp-filter" open>
      <summary>Explore</summary>
      <nav className="side-links" aria-label="Departments">
        {departments.map((d) => (
          <Link
            key={d.key}
            href={d.href}
            className={`side-link${active === d.key ? " active" : ""}`}
            aria-current={active === d.key ? "page" : undefined}
          >
            <d.icon size={15} stroke={1.8} aria-hidden />
            {d.label}
          </Link>
        ))}
      </nav>
    </details>
  );
}
