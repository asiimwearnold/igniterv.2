"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IconArrowDownRight, IconArrowUpRight, IconMinus } from "@tabler/icons-react";
import BottomSheet, { markSheetNavigation } from "@/components/shell/BottomSheet";
import { describeWorkload, workTrend, type Workload } from "@/lib/workload";
import WorkGauge from "./WorkGauge";

type PanelPos = { top: number; left: number; width: number; maxHeight: number };
type Mode = "closed" | "popover" | "sheet";

const EDGE = 8;
const PANEL_MAX_W = 320;
const PANEL_MAX_H = 500;

/**
 * Header gauge: a mini speedometer showing how much work is waiting (needle)
 * and whether today is piling up or draining (arrow). Desktop opens a portalled
 * popover under the chip (same technique as NotificationBell); phones open the
 * shared BottomSheet so it gets drag-to-dismiss and the Android Back button.
 */
export default function WorkloadChip({ workload }: { workload: Workload | null }) {
  const [mode, setMode] = useState<Mode>("closed");
  const [pos, setPos] = useState<PanelPos | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const lastPath = useRef(pathname);
  const open = mode !== "closed";

  /** Anchor the portalled panel under the chip, clamped inside the viewport. */
  const measure = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const header = trigger.closest(".dashboard-header");
    const anchorBottom = header
      ? Math.max(rect.bottom, header.getBoundingClientRect().bottom)
      : rect.bottom;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(PANEL_MAX_W, vw - EDGE * 2);
    const left = Math.max(EDGE, Math.min(rect.right - width, vw - width - EDGE));
    const top = anchorBottom + EDGE;
    setPos({
      top,
      left,
      width,
      maxHeight: Math.min(PANEL_MAX_H, Math.max(200, vh - top - EDGE)),
    });
  }, []);

  const close = useCallback((restoreFocus = false) => {
    setMode("closed");
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  // Popover only: Escape closes, and the panel follows the chip on resize/scroll.
  useEffect(() => {
    if (mode !== "popover") return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMode("closed");
        triggerRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [mode, measure]);

  // Move focus into the popover once it is painted.
  useEffect(() => {
    if (mode === "popover") panelRef.current?.focus({ preventScroll: true });
  }, [mode, pos]);

  // Navigating away (a link inside, browser Back) dismisses the panel.
  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    queueMicrotask(() => setMode("closed"));
  }, [pathname]);

  function toggle() {
    if (open) {
      close();
      return;
    }
    if (window.matchMedia("(max-width: 768px)").matches) {
      setMode("sheet");
      return;
    }
    measure();
    setMode("popover");
  }

  function followLink() {
    markSheetNavigation();
    close();
  }

  if (!workload) {
    return <div className="work-chip work-chip--loading" aria-hidden="true" />;
  }

  const trend = workTrend(workload.netToday);
  const TrendIcon =
    trend === "rising" ? IconArrowUpRight : trend === "falling" ? IconArrowDownRight : IconMinus;
  const label = describeWorkload(workload);

  const body = (
    <div className="work-pop">
      <div className="work-pop__dial">
        <WorkGauge
          load={workload.load}
          zone={workload.zone}
          open={workload.open}
          showReadout
          label={label}
        />
      </div>
      <p className="work-pop__flow">
        <span>
          <strong>{workload.arrivedToday}</strong> arrived
        </span>
        <span>
          <strong>{workload.clearedToday}</strong> cleared
        </span>
        <span className={`work-pop__net work-pop__net--${trend}`}>
          <TrendIcon size={12} stroke={2.6} aria-hidden />
          {workload.netToday === 0 ? "0" : Math.abs(workload.netToday)} net today
        </span>
      </p>
      <ul className="work-pop__lines">
        {workload.lines.map((line) => (
          <li key={line.key}>
            <Link href={line.href} className="work-pop__line" onClick={followLink}>
              <span>{line.label}</span>
              <span className="work-pop__count">{line.count}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="work-pop__note">
        Open items in your queues against a {workload.capacity}-item redline. The arrow is
        today&apos;s net: arrived minus cleared.
      </p>
      <Link href="/dashboard/board" className="dash-linkbtn" onClick={followLink}>
        Open board →
      </Link>
    </div>
  );

  const panel =
    mode === "popover" && pos && typeof document !== "undefined"
      ? createPortal(
          <>
            <div className="notif__overlay" onClick={() => close(true)} aria-hidden />
            <div
              ref={panelRef}
              className="notif__panel work-pop__panel"
              role="dialog"
              aria-modal="true"
              aria-label="Workload"
              tabIndex={-1}
              style={{ top: pos.top, left: pos.left, width: pos.width, maxHeight: pos.maxHeight }}
            >
              {body}
            </div>
          </>,
          document.body,
        )
      : null;

  return (
    <div className="work-chip">
      <button
        ref={triggerRef}
        type="button"
        className="work-chip__btn"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={label}
        onClick={toggle}
      >
        <span className="work-chip__dial" aria-hidden="true">
          <WorkGauge load={workload.load} zone={workload.zone} open={workload.open} />
        </span>
        <span className="work-chip__text" aria-hidden="true">
          <strong className="work-chip__count">{workload.open}</strong>
          <span className="work-chip__caption">open</span>
        </span>
        <span className={`work-chip__trend work-chip__trend--${trend}`} aria-hidden="true">
          <TrendIcon size={12} stroke={2.6} />
          {workload.netToday === 0 ? "0" : Math.abs(workload.netToday)}
        </span>
      </button>

      {panel}

      <BottomSheet
        open={mode === "sheet"}
        onClose={() => setMode("closed")}
        title="Workload"
        label="Workload gauge"
      >
        {body}
      </BottomSheet>
    </div>
  );
}
