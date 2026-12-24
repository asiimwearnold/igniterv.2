"use client";

import { useEffect } from "react";
import { useIsPhone } from "@/hooks/useIsPhone";

/**
 * Phones: every dashboard data table is styled as stacked cards. Each body cell
 * gets a `data-label` from its column header so the card rows stay readable.
 * Runs on mount and watches for tables that panels render after their data
 * loads (or after status changes).
 */
export default function DashboardPhoneTables() {
  const isPhone = useIsPhone();

  useEffect(() => {
    if (!isPhone) return;

    const apply = () => {
      document
        .querySelectorAll<HTMLTableElement>(".dashboard-table")
        .forEach((table) => {
          const headers = Array.from(table.querySelectorAll("thead th")).map(
            (th) => th.textContent?.trim() ?? "",
          );
          table.querySelectorAll("tbody tr").forEach((row) => {
            Array.from(row.children).forEach((cell, index) => {
              if (cell instanceof HTMLElement && !cell.dataset.label) {
                cell.dataset.label = headers[index] ?? "";
              }
            });
          });
        });
    };

    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [isPhone]);

  return null;
}
