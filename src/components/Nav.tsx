"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { IconMenu2, IconX } from "@tabler/icons-react";

const links = [
  { href: "/", label: "Inventory" },
  { href: "/services", label: "Services" },
  { href: "/school", label: "Driving School" },
  { href: "/licenses", label: "Licenses" },
  { href: "/contact", label: "Contact" },
];

export default function Nav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  }

  return (
    <nav>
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
          <Link href="/contact" className="nav-cta">
            Book Now
          </Link>
        </li>
      </ul>

      {/* Mobile toggle */}
      <button
        type="button"
        className="nav-toggle"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={open ? "Close menu" : "Open menu"}
      >
        {open ? <IconX size={24} /> : <IconMenu2 size={24} />}
      </button>

      {/* Mobile panel */}
      {open && (
        <div className="nav-mobile-panel">
          <ul>
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className={isActive(link.href) ? "nav-link--active" : ""}
                  onClick={() => setOpen(false)}
                >
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/contact" className="nav-cta" onClick={() => setOpen(false)}>
                Book Now
              </Link>
            </li>
          </ul>
        </div>
      )}
    </nav>
  );
}
