"use client";

import { useEffect, useRef, useState } from "react";
import {
  IconDownload,
  IconRefresh,
  IconWifiOff,
  IconX,
} from "@tabler/icons-react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type Platform =
  | "ios"
  | "ios-other"
  | "android"
  | "inapp"
  | "insecure"
  | "desktop";

const DISMISS_KEY = "igniterv:pwa-install-dismissed";
const DISMISS_MS = 7 * 24 * 60 * 60 * 1000;

/** Where is the visitor, and how can they install from there? */
function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  // Links opened from WhatsApp / Facebook / Instagram / TikTok stay inside an
  // in-app browser, which cannot install a PWA — they must open Chrome/Safari.
  if (/FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Line\/|TikTok|Snapchat|LinkedInApp/i.test(ua)) {
    return "inapp";
  }
  // Installing needs a secure context (HTTPS); localhost counts as secure.
  if (!window.isSecureContext) return "insecure";
  if (/iphone|ipad|ipod/i.test(ua)) {
    return /CriOS|FxiOS|EdgiOS/i.test(ua) ? "ios-other" : "ios";
  }
  if (/android/i.test(ua)) return "android";
  return "desktop";
}

export default function PwaManager() {
  const [installed, setInstalled] = useState(false);
  const [platform, setPlatform] = useState<Platform>("desktop");
  const [canPrompt, setCanPrompt] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [online, setOnline] = useState(true);
  const [updateReady, setUpdateReady] = useState(false);
  const promptRef = useRef<InstallPromptEvent | null>(null);
  const reloadingRef = useRef(false);

  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean };
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      nav.standalone === true;

    // Apply DOM/state updates after mount without sync setState in the effect body.
    Promise.resolve().then(() => {
      if (standalone) {
        setInstalled(true);
        document.documentElement.classList.add("is-standalone");
      }
      setPlatform(detectPlatform());
      setOnline(navigator.onLine);
    });

    // Service worker: production registers always; dev can opt in with
    // NEXT_PUBLIC_ENABLE_SW=1 (e.g. behind `npm run dev:https` or a tunnel).
    const swEnabled =
      process.env.NODE_ENV === "production" ||
      process.env.NEXT_PUBLIC_ENABLE_SW === "1";
    let registered = false;
    if (swEnabled && window.isSecureContext && "serviceWorker" in navigator) {
      const register = async () => {
        if (registered) return;
        registered = true;
        try {
          const reg = await navigator.serviceWorker.register("/sw.js", {
            scope: "/",
          });
          const watchWorker = (worker: ServiceWorker | null) => {
            if (!worker) return;
            worker.addEventListener("statechange", () => {
              if (
                worker.state === "installed" &&
                navigator.serviceWorker.controller
              ) {
                setUpdateReady(true);
              }
            });
          };
          if (reg.waiting && navigator.serviceWorker.controller) {
            setUpdateReady(true);
          }
          watchWorker(reg.installing);
          reg.addEventListener("updatefound", () => watchWorker(reg.installing));
        } catch {
          /* registration failed — browser falls back to normal web behavior */
        }
      };
      if (document.readyState === "complete") void register();
      else window.addEventListener("load", register, { once: true });
    }

    let dismissedAt = 0;
    try {
      dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) ?? 0);
    } catch {
      dismissedAt = 0;
    }
    const dismissedRecently = Date.now() - dismissedAt < DISMISS_MS;

    function onBeforeInstall(e: Event) {
      e.preventDefault();
      promptRef.current = e as InstallPromptEvent;
      setCanPrompt(true);
    }

    function onInstalled() {
      promptRef.current = null;
      setCanPrompt(false);
      setSheetOpen(false);
      setManualOpen(false);
      setInstalled(true);
      document.documentElement.classList.add("is-standalone");
    }

    // Triggered by "Install app" buttons (menu drawer / footer).
    function onManualTrigger() {
      setManualOpen(true);
      setSheetOpen(true);
    }

    function onControllerChange() {
      if (reloadingRef.current) {
        reloadingRef.current = false;
        window.location.reload();
      }
    }

    function goOnline() {
      setOnline(true);
    }
    function goOffline() {
      setOnline(false);
    }

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("igniterv:install", onManualTrigger);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener(
        "controllerchange",
        onControllerChange,
      );
    }

    // Fallback guidance when the browser never offers the native prompt —
    // shown at most once per browser session (and never within 7 days of a
    // dismissal) so it doesn't nag on every page load.
    let timer: number | undefined;
    const shownKey = "igniterv:pwa-install-shown";
    let shownThisSession = false;
    try {
      shownThisSession = window.sessionStorage.getItem(shownKey) === "1";
    } catch {
      shownThisSession = false;
    }
    if (
      !standalone &&
      !dismissedRecently &&
      !shownThisSession &&
      detectPlatform() !== "desktop"
    ) {
      timer = window.setTimeout(() => {
        try {
          window.sessionStorage.setItem(shownKey, "1");
        } catch {
          /* ignore */
        }
        setSheetOpen(true);
      }, 3000);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("igniterv:install", onManualTrigger);
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener(
          "controllerchange",
          onControllerChange,
        );
      }
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  async function install() {
    const pending = promptRef.current;
    if (!pending) return;
    await pending.prompt();
    const choice = await pending.userChoice.catch(() => null);
    if (choice?.outcome === "accepted") {
      promptRef.current = null;
      setCanPrompt(false);
      setSheetOpen(false);
      setManualOpen(false);
    } else {
      dismiss();
    }
  }

  function dismiss() {
    setSheetOpen(false);
    setManualOpen(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* storage unavailable (private mode) — just hide for this session */
    }
  }

  async function applyUpdate() {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker
        .getRegistration()
        .catch(() => null);
      if (reg?.waiting) {
        reloadingRef.current = true;
        reg.waiting.postMessage("SKIP_WAITING");
        window.setTimeout(() => {
          if (reloadingRef.current) {
            reloadingRef.current = false;
            window.location.reload();
          }
        }, 900);
        return;
      }
    }
    window.location.reload();
  }

  const showSheet = sheetOpen && !installed;

  return (
    <>
      {!online && (
        <div className="app-pill app-pill--offline" role="status">
          <IconWifiOff size={15} aria-hidden /> You&apos;re offline — showing
          saved content
        </div>
      )}
      {online && updateReady && (
        <button
          type="button"
          className="app-pill app-pill--update"
          onClick={applyUpdate}
        >
          <IconRefresh size={15} aria-hidden /> New version ready — Refresh
        </button>
      )}
      {showSheet && (
        <aside
          className="install-sheet"
          role="dialog"
          aria-label="Install the Ignite RV app"
        >
          <div className="install-sheet__grab" aria-hidden />
          <button
            type="button"
            className="install-sheet__close"
            onClick={dismiss}
            aria-label="Dismiss install prompt"
          >
            <IconX size={18} aria-hidden />
          </button>
          <div className="install-sheet__hero">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-192.png"
              alt=""
              width={52}
              height={52}
              className="install-sheet__icon"
            />
            <div>
              <strong>Get the Ignite RV app</strong>
              <span>
                Full-screen, faster launches and offline browsing from your
                home screen.
              </span>
            </div>
          </div>

          {canPrompt ? (
            <p className="install-sheet__copy">
              Tap <b>Install app</b> to add Ignite RV to your home screen — it
              opens like a native app.
            </p>
          ) : platform === "ios" ? (
            <ol className="install-sheet__steps">
              <li>
                Tap the <b>Share</b> button in Safari&apos;s toolbar.
              </li>
              <li>
                Scroll down and tap <b>Add to Home Screen</b>.
              </li>
              <li>
                Tap <b>Add</b> — Ignite RV opens full-screen from your home
                screen.
              </li>
            </ol>
          ) : platform === "ios-other" ? (
            <ol className="install-sheet__steps">
              <li>
                Open this page in <b>Safari</b> (browser menu → Open in Safari).
              </li>
              <li>
                Tap <b>Share</b> → <b>Add to Home Screen</b> → <b>Add</b>.
              </li>
            </ol>
          ) : platform === "android" ? (
            <p className="install-sheet__copy">
              Open Chrome&apos;s <b>⋮</b> menu and tap <b>Install app</b> (or{" "}
              <b>Add to Home screen</b>). If it isn&apos;t there yet, reload
              once and try again.
            </p>
          ) : platform === "inapp" ? (
            <p className="install-sheet__copy">
              You&apos;re in an in-app browser. Tap <b>⋮</b> →{" "}
              <b>Open in Chrome</b> (or Safari), then install from there.
            </p>
          ) : platform === "insecure" ? (
            <p className="install-sheet__copy">
              Installing needs a secure <b>https://</b> address. Open this site
              over HTTPS on your phone, then install from there.
            </p>
          ) : (
            <p className="install-sheet__copy">
              Click the <b>install icon</b> in your browser&apos;s address bar,
              or open the browser menu → <b>Install app</b>.
            </p>
          )}

          <div className="install-sheet__actions">
            {canPrompt && (
              <button
                type="button"
                className="btn-primary install-sheet__cta"
                onClick={install}
              >
                <IconDownload size={16} aria-hidden /> Install app
              </button>
            )}
            <button
              type="button"
              className="btn-outline install-sheet__later"
              onClick={dismiss}
            >
              {manualOpen ? "Close" : "Not now"}
            </button>
          </div>
        </aside>
      )}
    </>
  );
}
