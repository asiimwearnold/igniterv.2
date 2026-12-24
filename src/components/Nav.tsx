"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  IconArrowLeft,
  IconBrandWhatsapp,
  IconCoin,
  IconDownload,
  IconEngine,
  IconId,
  IconKey,
  IconLayoutGrid,
  IconPhone,
  IconSchool,
  IconShoppingCart,
  IconTag,
  IconTool,
  IconUser,
  IconUsers,
  IconX,
} from "@tabler/icons-react";
import { useCart } from "@/context/CartContext";
import { fetchJsonCachedOptional } from "@/lib/client-cache";
import { classifyRoute, hasInAppHistory } from "@/lib/app-shell";
import { useScreenOverride } from "@/components/shell/screen-store";
import { SITE, whatsappMessage } from "@/lib/site";

const links = [
  { href: "/marketplace", label: "Marketplace" },
  { href: "/rent", label: "Rent" },
  { href: "/equipment", label: "Parts" },
  { href: "/mechanics", label: "Mechanics" },
  { href: "/sell", label: "Sell" },
  { href: "/services", label: "Services" },
  { href: "/school", label: "School" },
  { href: "/contact", label: "Contact" },
];

const drawerGroups = [
  {
    title: "Shop",
    items: [
      { href: "/marketplace", label: "Marketplace", icon: IconLayoutGrid },
      { href: "/rent", label: "Rent a car", icon: IconKey },
      { href: "/equipment", label: "Parts & accessories", icon: IconTool },
      { href: "/mechanics", label: "Mechanics", icon: IconEngine },
    ],
  },
  {
    title: "Sell & earn",
    items: [
      { href: "/sell", label: "Sell your car or parts", icon: IconTag },
      { href: "/hosts", label: "Rent out your car", icon: IconCoin },
      { href: "/partners", label: "Become a partner", icon: IconUsers },
    ],
  },
  {
    title: "More",
    items: [
      { href: "/services", label: "Services", icon: IconLayoutGrid },
      { href: "/school", label: "Driving school", icon: IconSchool },
      { href: "/licenses", label: "License processing", icon: IconId },
      { href: "/contact", label: "Contact us", icon: IconPhone },
    ],
  },
];

export default function Nav() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [customerName, setCustomerName] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const { count: cartCount } = useCart();
  const route = classifyRoute(pathname);
  const override = useScreenOverride();
  const pushed = route.kind === "pushed" || Boolean(override?.back);
  const appTitle = override?.title ?? route.title;

  /** AppBar back chevron: in-app history uses history.back(), deep links go to the parent screen. */
  function handleBack() {
    if (override?.onBack) {
      override.onBack();
      return;
    }
    if (hasInAppHistory()) router.back();
    else router.replace(route.parent);
  }

  useEffect(() => {
    let active = true;
    fetchJsonCachedOptional<{ customer: { name: string } | null }>(
      "/api/auth/customer/me",
      { customer: null },
      3000,
    ).then((json) => {
      if (active) setCustomerName(json.customer?.name ?? null);
    });
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 20);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    function updateNavHeight() {
      const height = navRef.current?.offsetHeight ?? 64;
      document.documentElement.style.setProperty("--nav-height", `${height}px`);
    }

    updateNavHeight();
    window.addEventListener("resize", updateNavHeight);
    return () => window.removeEventListener("resize", updateNavHeight);
  }, []);

  // While the drawer is open: lock page scroll + close on Escape.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  }

  return (
    <>
      <nav
        ref={navRef}
        className={pushed ? "site-nav nav--pushed" : "site-nav"}
        style={{
          boxShadow: scrolled
            ? "0 1px 0 rgba(255,255,255,0.04), 0 4px 24px rgba(0,0,0,0.3)"
            : "none",
        }}
      >
        {/* Phone pushed-screen AppBar (hidden on desktop via mobile.css) */}
        {pushed && (
          <div className="appbar-pushed">
            <button
              type="button"
              className="appbar-back"
              onClick={handleBack}
              aria-label={`Back${appTitle ? ` (${appTitle})` : ""}`}
              title="Back"
            >
              <IconArrowLeft size={22} stroke={1.9} aria-hidden />
            </button>
            <span className="appbar-title">{appTitle}</span>
          </div>
        )}

        <Link href="/" className="logo" onClick={() => setOpen(false)}>
          IGNITE <span>RV</span>
        </Link>

        {/* Desktop */}
        <ul className="nav-desktop">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className={isActive(link.href) ? "nav-link--active" : ""}
              >
                {link.label}
              </Link>
            </li>
          ))}
          <li>
            <Link
              href={customerName ? "/account" : "/login"}
              className="nav-icon-link"
              aria-label={customerName ? "My Account" : "Sign in"}
              title={customerName ? `My Account — ${customerName}` : "Sign in"}
            >
              <IconUser size={17} stroke={1.9} aria-hidden />
              <span className="nav-icon-link__label">
                {customerName ? customerName.split(" ")[0] : "Sign in"}
              </span>
            </Link>
          </li>
          <li>
            <Link
              href="/cart"
              className="nav-cta nav-cart"
              aria-label={`Cart, ${cartCount} item${cartCount === 1 ? "" : "s"}`}
            >
              <IconShoppingCart size={15} stroke={2} aria-hidden />
              Cart
              {cartCount > 0 && <span className="nav-cart__count">{cartCount}</span>}
            </Link>
          </li>
        </ul>

        {/* Mobile app-bar actions (shown under 768px via mobile.css) */}
        <div className="nav-mobile-actions">
          {route.cartAction && !override?.hideTabBar && (
            <Link
              href="/cart"
              className="nav-mobile-icon"
              aria-label={`Cart, ${cartCount} item${cartCount === 1 ? "" : "s"}`}
            >
              <IconShoppingCart size={21} stroke={1.8} aria-hidden />
              {cartCount > 0 && (
                <span className="nav-mobile-icon__badge">{cartCount}</span>
              )}
            </Link>
          )}
          {!pushed && (
            <button
              type="button"
              className="nav-toggle"
              onClick={() => setOpen(true)}
              aria-expanded={open}
              aria-controls="nav-drawer"
              aria-label="Open menu"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <line x1="3" y1="7" x2="21" y2="7" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                <line x1="3" y1="12" x2="21" y2="12" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                <line x1="3" y1="17" x2="15" y2="17" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
              </svg>
            </button>
          )}
        </div>
      </nav>

      {/* Mobile slide-in drawer */}
      {open && (
        <>
          <div
            className="nav-drawer-backdrop"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <aside
            id="nav-drawer"
            className="nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
          >
            <div className="nav-drawer__head">
              <span className="logo">
                IGNITE <span>RV</span>
              </span>
              <button
                type="button"
                className="nav-drawer__close"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
              >
                <IconX size={20} aria-hidden />
              </button>
            </div>

            <div className="nav-drawer__account">
              <Link
                href={customerName ? "/account" : "/login"}
                className="nav-drawer__account-link"
                onClick={() => setOpen(false)}
              >
                <IconUser size={18} aria-hidden />
                {customerName ? `My Account — ${customerName.split(" ")[0]}` : "Sign in"}
              </Link>
              <Link
                href="/cart"
                className="nav-drawer__account-link"
                onClick={() => setOpen(false)}
              >
                <IconShoppingCart size={18} aria-hidden /> Cart
                {cartCount > 0 ? ` (${cartCount})` : ""}
              </Link>
            </div>

            <div className="nav-drawer__nav" role="navigation" aria-label="Mobile navigation">
              {drawerGroups.map((group) => (
                <div key={group.title} className="nav-drawer__group">
                  <span className="nav-drawer__title">{group.title}</span>
                  {group.items.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`nav-drawer__link${isActive(item.href) ? " is-active" : ""}`}
                      onClick={() => setOpen(false)}
                    >
                      <item.icon size={18} stroke={1.8} aria-hidden />
                      {item.label}
                    </Link>
                  ))}
                </div>
              ))}
            </div>

            <div className="nav-drawer__foot">
              <div className="nav-drawer__contact-row">
                <a href={`tel:${SITE.phoneTel}`} className="nav-drawer__contact">
                  <IconPhone size={16} aria-hidden /> Call us
                </a>
                <a
                  href={whatsappMessage("Hi Ignite RV, I'd like to enquire.")}
                  className="nav-drawer__contact nav-drawer__contact--wa"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <IconBrandWhatsapp size={16} aria-hidden /> WhatsApp
                </a>
              </div>
              <button
                type="button"
                className="nav-drawer__install pwa-install-btn"
                onClick={() => {
                  setOpen(false);
                  window.dispatchEvent(new Event("igniterv:install"));
                }}
              >
                <IconDownload size={16} aria-hidden /> Install the app
              </button>
            </div>
          </aside>
        </>
      )}
    </>
  );
}
