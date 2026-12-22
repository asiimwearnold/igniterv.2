"use client";

import { useEffect } from "react";

/**
 * Tracks the on-screen keyboard (visualViewport) and exposes its height as
 * `--kb-inset` on <html> plus a `kb-open` class while it is open. Phones use
 * this to hide the tab bar and lift fixed action bars above the keyboard so
 * the primary button is never covered by it.
 */
export function useKeyboardInset() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    const root = document.documentElement;
    let frame = 0;

    const update = () => {
      frame = 0;
      const inset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      const open = inset > 90;
      root.style.setProperty("--kb-inset", `${open ? Math.round(inset) : 0}px`);
      root.classList.toggle("kb-open", open);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    vv.addEventListener("resize", schedule);
    vv.addEventListener("scroll", schedule);
    window.addEventListener("orientationchange", schedule);
    update();

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      vv.removeEventListener("resize", schedule);
      vv.removeEventListener("scroll", schedule);
      window.removeEventListener("orientationchange", schedule);
      root.style.removeProperty("--kb-inset");
      root.classList.remove("kb-open");
    };
  }, []);
}
