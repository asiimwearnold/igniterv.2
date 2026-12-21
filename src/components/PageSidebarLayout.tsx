"use client";

import { useState } from "react";
import SidebarExplore from "./SidebarExplore";

export type PageSection = { href: string; label: string };

/**
 * Shared sidebar wrapper for user-facing pages: "On this page" anchor links +
 * the Explore department links, sticky on desktop and a slide-over drawer on
 * mobile (same pattern as the marketplace filter sidebar).
 */
export default function PageSidebarLayout({
  active,
  sections,
  children,
}: {
  active?: string;
  sections?: PageSection[];
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mp-layout page-with-sidebar">
      {open && (
        <div
          className="mp-sidebar-overlay"
          onClick={() => setOpen(false)}
          aria-hidden
        />
      )}

      <aside
        className={`mp-sidebar${open ? " mp-sidebar--open" : ""}`}
        aria-label="Page menu"
      >
        <div className="mp-sidebar__head">
          <strong>Menu</strong>
          <button
            type="button"
            className="mp-sidebar__close"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          >
            ✕
          </button>
        </div>

        {sections && sections.length > 0 && (
          <details className="mp-filter" open>
            <summary>On this page</summary>
            <nav className="side-links" aria-label="On this page">
              {sections.map((s) => (
                <a
                  key={s.href}
                  href={s.href}
                  className="side-link"
                  onClick={() => setOpen(false)}
                >
                  {s.label}
                </a>
              ))}
            </nav>
          </details>
        )}

        <SidebarExplore active={active} />
      </aside>

      <div className="mp-results">
        <button
          type="button"
          className="mp-filters-btn side-menu-btn"
          onClick={() => setOpen(true)}
        >
          Sections
        </button>
        {children}
      </div>
    </div>
  );
}
