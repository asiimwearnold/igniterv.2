"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { IconAlertTriangle, IconCircleCheck } from "@tabler/icons-react";

export type ToastTone = "default" | "success" | "error";
type ToastItem = {
  id: number;
  message: string;
  tone: ToastTone;
  action?: { label: string; onClick: () => void };
};

let items: ToastItem[] = [];
let seq = 0;
const EMPTY: ToastItem[] = [];
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function dismiss(id: number) {
  items = items.filter((item) => item.id !== id);
  emit();
}

/**
 * Show a short app-style toast. Safe to call from any client code
 * (`toast("Saved")`); renders through <Toaster />, mounted once by ShellRuntime.
 */
export function toast(
  message: string,
  tone: ToastTone = "default",
  ms = 2600,
  action?: { label: string; onClick: () => void },
) {
  if (typeof window === "undefined") return;
  const id = ++seq;
  // Keep at most 3 visible; oldest drops off.
  items = [...items.slice(-2), { id, message, tone, action }];
  emit();
  window.setTimeout(() => dismiss(id), ms);
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

/** App toast viewport. Mounted once in RootLayout (via ShellRuntime). */
export function Toaster() {
  const list = useSyncExternalStore(
    subscribe,
    () => items,
    () => EMPTY,
  );

  if (!list.length || typeof document === "undefined") return null;

  return createPortal(
    <div className="toaster" role="status" aria-live="polite">
      {list.map((item) => (
        <div
          key={item.id}
          className={`toast toast--${item.tone}`}
          onClick={() => dismiss(item.id)}
        >
          {item.tone === "success" ? (
            <IconCircleCheck size={17} aria-hidden />
          ) : item.tone === "error" ? (
            <IconAlertTriangle size={17} aria-hidden />
          ) : null}
          <span>{item.message}</span>
          {item.action && (
            <button
              type="button"
              className="toast__action"
              onClick={(event) => {
                event.stopPropagation();
                item.action?.onClick();
                dismiss(item.id);
              }}
            >
              {item.action.label}
            </button>
          )}
        </div>
      ))}
    </div>,
    document.body,
  );
}
