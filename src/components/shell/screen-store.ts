"use client";

import { useSyncExternalStore } from "react";

/**
 * Lets an in-page flow (e.g. the phone Sell steps) temporarily take over the
 * app shell: show the AppBar back chevron + a title, and hide the tab bar,
 * without changing the URL or the route classification.
 */
export type ScreenOverride = {
  /** Show the AppBar back chevron instead of the logo. */
  back: boolean;
  /** Hide the bottom tab bar. */
  hideTabBar: boolean;
  /** Short AppBar title for the current step. */
  title?: string;
  /** Called by the AppBar back button; defaults to browser Back. */
  onBack?: () => void;
} | null;

let current: ScreenOverride = null;
const listeners = new Set<() => void>();

export function setScreenOverride(next: ScreenOverride) {
  current = next;
  for (const listener of listeners) listener();
}

export function getScreenOverride(): ScreenOverride {
  return current;
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

export function useScreenOverride(): ScreenOverride {
  return useSyncExternalStore(subscribe, getScreenOverride, () => null);
}
