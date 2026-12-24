"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  classifyRoute,
  popShellStackTo,
  pushShellStack,
  readScrollMemory,
  saveScrollMemory,
} from "@/lib/app-shell";
import { useKeyboardInset } from "@/hooks/useKeyboardInset";
import { Toaster } from "@/components/shell/Toast";

type Direction = "push" | "pop" | "tab";

/**
 * Mounted once in RootLayout so it survives client-side navigations (SiteLayout
 * remounts per page). It gives phones native-style screen transitions:
 *
 *  - pushed screens slide in from the right; Back slides back from the left;
 *    tab switches cross-fade,
 *  - the screen stack remembers in-app history for the AppBar back chevron,
 *  - tab scroll positions are remembered across tab switches,
 *  - `data-shell` / `data-nav` on <html> drive the shell CSS,
 *  - the keyboard inset hook and the toast viewport live here.
 *
 * Desktop gets none of the motion (its existing page fade is unchanged).
 */
export default function ShellRuntime() {
  const pathname = usePathname() ?? "/";
  const prevRef = useRef<string | null>(null);
  const backRef = useRef(false);
  const backTimer = useRef(0);

  useKeyboardInset();

  // popstate marks the next pathname change as a Back navigation. A popstate
  // without a path change (e.g. a BottomSheet closing its history entry) is
  // cleared by the timer so the following forward navigation isn't misread.
  useEffect(() => {
    const onPop = () => {
      backRef.current = true;
      window.clearTimeout(backTimer.current);
      backTimer.current = window.setTimeout(() => {
        backRef.current = false;
      }, 500);
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.clearTimeout(backTimer.current);
    };
  }, []);

  // Phones: the shell handles scroll restoration (tab memory + back restore).
  useEffect(() => {
    if (
      window.matchMedia("(max-width: 768px)").matches &&
      "scrollRestoration" in window.history
    ) {
      window.history.scrollRestoration = "manual";
    }
  }, []);

  // Keep the current screen's scroll offset for when the user comes back.
  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        saveScrollMemory(pathname, window.scrollY);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [pathname]);

  // Classify the navigation, animate it, and restore the right scroll offset.
  useEffect(() => {
    const root = document.documentElement;
    const to = classifyRoute(pathname);
    const prev = prevRef.current;

    root.dataset.shell = to.kind;

    if (prev === null) {
      pushShellStack(pathname);
      prevRef.current = pathname;
      return;
    }
    if (prev === pathname) return;

    const from = classifyRoute(prev);
    const wasBack = backRef.current;
    backRef.current = false;
    window.clearTimeout(backTimer.current);

    let direction: Direction;
    if (wasBack) {
      direction = "pop";
      popShellStackTo(pathname);
    } else {
      pushShellStack(pathname);
      if (to.kind === "pushed") direction = "push";
      else if (from.kind === "pushed") direction = "pop";
      else direction = "tab";
    }

    if (window.matchMedia("(max-width: 768px)").matches) {
      delete root.dataset.nav;
      void root.offsetWidth; // restart the CSS animation
      root.dataset.nav = direction;
      window.setTimeout(() => {
        if (root.dataset.nav === direction) delete root.dataset.nav;
      }, 360);
    }

    const remember = direction === "pop" || (direction === "tab" && to.kind === "tab-root");
    const y = remember ? (readScrollMemory()[pathname] ?? 0) : 0;
    window.requestAnimationFrame(() => {
      window.scrollTo(0, y);
      window.requestAnimationFrame(() => window.scrollTo(0, y));
    });

    prevRef.current = pathname;
  }, [pathname]);

  return <Toaster />;
}
