"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import { IconX } from "@tabler/icons-react";

let sheetNavigatingUntil = 0;

/**
 * Call right before a `<Link>` inside a BottomSheet closes the sheet and
 * navigates, so the sheet's unmount cleanup does not call `history.back()`
 * and undo the route transition.
 */
export function markSheetNavigation() {
  sheetNavigatingUntil = Date.now() + 1000;
}

/** Sheets currently on screen. Keeps the shared history entries honest. */
const openSheets = new Set<string>();

type BottomSheetProps = {
  open: boolean;
  onClose: () => void;
  /** Header title. Omit for bare sheets that render their own header. */
  title?: string;
  /** Accessible name when there is no visible title. */
  label?: string;
  /** Hide the built-in header (grabber stays so the sheet can still be dragged). */
  bare?: boolean;
  /**
   * `full` fills the screen for media viewers: no grabber, no drag, the body
   * gets the whole panel (photo lightbox).
   */
  size?: "default" | "full";
  /**
   * `sheet` (default) rises from the bottom at every width. `drawer` is the
   * desktop edit panel: right-anchored, full height, one column of fields.
   * Phones still get the bottom sheet, so a drawer adds no phone surface.
   */
  variant?: "sheet" | "drawer";
  /** Extra control in the built-in header, left of the close button (e.g. "Clear all"). */
  headerAction?: ReactNode;
  /** Pinned footer under the scrolling body (e.g. the primary apply button). */
  footer?: ReactNode;
  children: ReactNode;
};

/**
 * App-style bottom sheet: rises from the bottom, drag-to-dismiss, backdrop tap,
 * Escape, and the phone/Android Back button closes it (one history entry).
 */
export default function BottomSheet({
  open,
  onClose,
  title,
  label,
  bare = false,
  size = "default",
  variant = "sheet",
  headerAction,
  footer,
  children,
}: BottomSheetProps) {
  const sheetId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const drag = useRef<{ startY: number; startT: number; dy: number } | null>(null);
  const [dragY, setDragY] = useState(0);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Scroll lock + focus restore + history entry so Back closes the sheet.
  useEffect(() => {
    if (!open) return;
    const openPath = window.location.pathname + window.location.search;
    // A sheet that replaces another in the same commit (board card → lead
    // details) takes over the vacated entry instead of stacking a second one,
    // so Back never lands on a dead entry.
    const current = window.history.state as { __sheet?: string } | null;
    const takenOver = Boolean(current?.__sheet && !openSheets.has(current.__sheet));
    openSheets.add(sheetId);
    try {
      if (takenOver) {
        window.history.replaceState({ ...(current ?? {}), __sheet: sheetId }, "");
      } else {
        window.history.pushState({ ...(current ?? {}), __sheet: sheetId }, "");
      }
    } catch {
      /* history is best-effort */
    }

    let closedByPop = false;
    const onPop = () => {
      // Our entry is the current one again (a sheet opened above us was
      // closed): stay open, only the top sheet goes away.
      if (window.history.state?.__sheet === sheetId) return;
      closedByPop = true;
      onCloseRef.current();
    };
    window.addEventListener("popstate", onPop);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panelRef.current?.focus({ preventScroll: true });

    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.({ preventScroll: true });
      openSheets.delete(sheetId);
      // Closed by our own UI (not by Back, not by a route change): drop the
      // history entry we added so Back stays natural on the screen. Deferred
      // one microtask because a sheet replacing this one pushes (or takes
      // over) its entry during the same commit, and that entry must not be
      // undone by our history.back().
      const samePath = window.location.pathname + window.location.search === openPath;
      if (!closedByPop && samePath && Date.now() > sheetNavigatingUntil) {
        queueMicrotask(() => {
          const top = window.history.state?.__sheet;
          if (top && !openSheets.has(top)) window.history.back();
        });
      }
    };
  }, [open, sheetId]);

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    // Mouse users close with the X, Escape or the backdrop, never by dragging,
    // and dragging the title on desktop fights text selection.
    if (event.pointerType === "mouse") return;
    // The desktop drawer is a fixed side panel; only phones get the drag gesture.
    if (variant === "drawer" && window.matchMedia("(min-width: 769px)").matches) return;
    // Never capture the pointer when the press began on an interactive control:
    // capture would retarget pointerup to this handle and swallow the click on
    // the close button (and any headerAction button).
    if (
      (event.target as Element | null)?.closest?.(
        "button, a, input, select, textarea, label",
      )
    ) {
      return;
    }
    drag.current = { startY: event.clientY, startT: performance.now(), dy: 0 };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    const dy = Math.max(0, event.clientY - drag.current.startY);
    drag.current.dy = dy;
    setDragY(dy);
  }

  function onPointerEnd() {
    const current = drag.current;
    drag.current = null;
    if (!current) return;
    const elapsed = Math.max(1, performance.now() - current.startT);
    const velocity = current.dy / elapsed;
    setDragY(0);
    if (current.dy > 110 || velocity > 0.6) onCloseRef.current();
  }

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className={`sheet-root${variant === "drawer" ? " sheet-root--drawer" : ""}`}>
      <div
        className="sheet-backdrop"
        onClick={() => onCloseRef.current()}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        className={`sheet-panel${size === "full" ? " sheet-panel--full" : ""}${variant === "drawer" ? " sheet-panel--drawer" : ""}${dragY > 0 ? " is-dragging" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title ? undefined : (label ?? "Options")}
        aria-labelledby={title ? `${sheetId}-title` : undefined}
        tabIndex={-1}
        style={dragY ? { transform: `translateY(${dragY}px)` } : undefined}
      >
        {size === "full" ? null : (
          <div
            className="sheet-handle"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
          >
            <span className="sheet-grab" aria-hidden="true" />
            {!bare && title ? (
              <div className="sheet-head">
                <h2 id={`${sheetId}-title`} className="sheet-title">
                  {title}
                </h2>
                {headerAction}
                <button
                  type="button"
                  className="sheet-close"
                  onClick={() => onCloseRef.current()}
                  aria-label="Close"
                >
                  <IconX size={20} aria-hidden />
                </button>
              </div>
            ) : null}
          </div>
        )}
        <div className="sheet-body">{children}</div>
        {footer ? <div className="sheet-foot">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
