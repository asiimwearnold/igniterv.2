/**
 * Mobile app shell routing model — a native-style screen graph on top of the
 * shared website routes.
 *
 *  - `tab-root`: a top-level tab screen. Shows the bottom tab bar and the
 *    logo app bar. (`/marketplace`, `/rent`, `/equipment`, `/sell`, `/account`)
 *  - `pushed`:   every other screen. Shows the AppBar with a back chevron and
 *    a short title, and NO bottom tab bar. Back pops one screen; when there is
 *    no in-app history (deep link / shared listing) it goes to `parent`.
 *
 * URLs are unchanged between web and mobile — this module only decides how a
 * route is *presented* to the phone shell.
 */
export type ShellKind = "tab-root" | "pushed";
export type TabKey = "shop" | "rent" | "parts" | "sell" | "account";

export type ShellRoute = {
  kind: ShellKind;
  /** Bottom tab to highlight (`null` on pushed screens — no tab bar shown). */
  tab: TabKey | null;
  /** Short screen title for the pushed AppBar. */
  title: string;
  /** Back target when there is no in-app history (deep link). */
  parent: string;
  /** Whether the AppBar shows the cart shortcut on this screen. */
  cartAction: boolean;
};

const TAB_ROOTS: Record<string, { tab: TabKey; title: string }> = {
  "/": { tab: "shop", title: "Shop" },
  "/marketplace": { tab: "shop", title: "Shop" },
  "/rent": { tab: "rent", title: "Rent" },
  "/equipment": { tab: "parts", title: "Parts" },
  "/sell": { tab: "sell", title: "Sell" },
  "/account": { tab: "account", title: "Account" },
};

function pushed(title: string, parent: string, cartAction = true): ShellRoute {
  return { kind: "pushed", tab: null, title, parent, cartAction };
}

export function classifyRoute(pathname: string | null | undefined): ShellRoute {
  const path = (pathname ?? "/").split("?")[0] || "/";

  const root = TAB_ROOTS[path];
  if (root) {
    return { kind: "tab-root", tab: root.tab, title: root.title, parent: path, cartAction: true };
  }

  if (path.startsWith("/listings/")) return pushed("Listing", "/marketplace");
  if (path.startsWith("/marketplace/")) return pushed("Listing", "/marketplace");
  if (path === "/cart") return pushed("Cart", "/marketplace", false);
  if (path === "/checkout") return pushed("Checkout", "/cart", false);
  if (path === "/compare") return pushed("Compare", "/marketplace");
  if (path === "/login") return pushed("Sign in", "/account", false);
  if (path === "/register") return pushed("Create account", "/account", false);
  if (path === "/mechanics") return pushed("Mechanics", "/marketplace");
  if (path.startsWith("/mechanics/")) return pushed("Mechanic", "/mechanics");
  if (path === "/services") return pushed("Services", "/marketplace");
  if (path === "/school") return pushed("Driving school", "/marketplace");
  if (path === "/licenses") return pushed("Licence processing", "/marketplace");
  if (path === "/hosts") return pushed("Rent out your car", "/marketplace");
  if (path === "/partners") return pushed("Become a partner", "/marketplace");
  if (path === "/contact") return pushed("Contact", "/marketplace");
  if (path === "/partner" || path.startsWith("/partner/")) {
    return pushed("Partner portal", "/marketplace", false);
  }
  if (path === "/offline") return pushed("Offline", "/marketplace", false);

  // 404 and anything not listed above: pushed screen with a safe parent.
  return pushed("Ignite RV", "/marketplace");
}

/* ── In-app history stack ───────────────────────────────────────────────
   Remembers the pathnames visited in this browser session so the AppBar back
   chevron can distinguish "there is an in-app screen behind this one" (use
   history.back()) from "this was a deep link" (go to the parent screen). */

const STACK_KEY = "igniterv:shell-stack";
const STACK_MAX = 24;

function hasSession(): boolean {
  return typeof window !== "undefined" && typeof window.sessionStorage !== "undefined";
}

export function readShellStack(): string[] {
  if (!hasSession()) return [];
  try {
    const raw = window.sessionStorage.getItem(STACK_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function writeShellStack(stack: string[]) {
  if (!hasSession()) return;
  try {
    window.sessionStorage.setItem(STACK_KEY, JSON.stringify(stack.slice(-STACK_MAX)));
  } catch {
    /* private mode / quota — history is a nicety, never a requirement */
  }
}

/** Record a forward navigation (new screen pushed on top of the stack). */
export function pushShellStack(pathname: string) {
  const stack = readShellStack();
  if (stack[stack.length - 1] !== pathname) {
    stack.push(pathname);
    writeShellStack(stack);
  }
}

/** A back navigation landed on `pathname`: unwind to that entry if present. */
export function popShellStackTo(pathname: string) {
  const stack = readShellStack();
  const idx = stack.lastIndexOf(pathname);
  if (idx === -1) return;
  writeShellStack(stack.slice(0, idx + 1));
}

/** True when there is a previous in-app screen behind the current one. */
export function hasInAppHistory(): boolean {
  return readShellStack().length > 1;
}

/* ── Per-screen scroll memory (phones) ────────────────────────────────── */

const SCROLL_KEY = "igniterv:shell-scroll";

export function readScrollMemory(): Record<string, number> {
  if (!hasSession()) return {};
  try {
    const raw = window.sessionStorage.getItem(SCROLL_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function saveScrollMemory(pathname: string, y: number) {
  if (!hasSession()) return;
  try {
    const all = readScrollMemory();
    all[pathname] = Math.max(0, Math.round(y));
    window.sessionStorage.setItem(SCROLL_KEY, JSON.stringify(all));
  } catch {
    /* ignore */
  }
}
