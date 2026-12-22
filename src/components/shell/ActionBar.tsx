"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Fixed bottom action bar for pushed screens (the screen's primary CTA).
 * Portalled to <body> so it is never trapped by a transformed ancestor, and
 * lifted above the on-screen keyboard by the `--kb-inset` CSS variable.
 */
export default function ActionBar({
  children,
  label,
}: {
  children: ReactNode;
  label?: string;
}) {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("has-actionbar");
    return () => root.classList.remove("has-actionbar");
  }, []);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="action-bar" role={label ? "region" : undefined} aria-label={label}>
      {children}
    </div>,
    document.body,
  );
}
