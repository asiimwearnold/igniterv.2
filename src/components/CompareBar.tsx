"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconGitCompare, IconX } from "@tabler/icons-react";
import { useCompare } from "@/context/CompareContext";

export default function CompareBar() {
  const pathname = usePathname();
  const { items, remove, clear } = useCompare();

  if (items.length === 0 || pathname.startsWith("/dashboard") || pathname === "/compare") {
    return null;
  }

  const ids = items.map((i) => encodeURIComponent(i.id)).join(",");

  return (
    <div className="compare-bar" role="region" aria-label="Compare listings">
      <div className="compare-bar__inner">
        <span className="compare-bar__label">
          <IconGitCompare size={16} aria-hidden /> Compare ({items.length}/4)
        </span>
        <div className="compare-bar__items">
          {items.map((item) => (
            <span key={item.id} className="compare-bar__chip">
              {item.name}
              <button
                type="button"
                aria-label={`Remove ${item.name} from compare`}
                onClick={() => remove(item.id)}
              >
                <IconX size={12} aria-hidden />
              </button>
            </span>
          ))}
        </div>
        <div className="compare-bar__actions">
          <button type="button" className="compare-bar__clear" onClick={clear}>
            Clear
          </button>
          {items.length >= 2 ? (
            <Link href={`/compare?ids=${ids}`} className="compare-bar__go">
              Compare now
            </Link>
          ) : (
            <span className="compare-bar__hint">Pick one more to compare</span>
          )}
        </div>
      </div>
    </div>
  );
}
