// "use client";

// import Link from "next/link";
// import { usePathname } from "next/navigation";
// import { useState } from "react";
// import { IconMenu2, IconX } from "@tabler/icons-react";

// const links = [
//   { href: "/", label: "Inventory" },
//   { href: "/services", label: "Services" },
//   { href: "/school", label: "Driving School" },
//   { href: "/licenses", label: "Licenses" },
//   { href: "/contact", label: "Contact" },
// ];

// export default function Nav() {
//   const pathname = usePathname();
//   const [open, setOpen] = useState(false);

//   function isActive(href: string) {
//     if (href === "/") return pathname === "/";
//     return pathname.startsWith(href);
//   }

//   return (
//     <nav>
//       <Link href="/" className="logo" onClick={() => setOpen(false)}>
//         IGNITE <span>RV</span>
//       </Link>

//       {/* Desktop */}
//       <ul className="nav-desktop">
//         {links.map((link) => (
//           <li key={link.href}>
//             <Link
//               href={link.href}
//               className={isActive(link.href) ? "nav-link--active" : ""}
//             >
//               {link.label}
//             </Link>
//           </li>
//         ))}
//         <li>
//           <Link href="/contact" className="nav-cta">
//             Book Now
//           </Link>
//         </li>
//       </ul>

//       {/* Mobile toggle */}
//       <button
//         type="button"
//         className="nav-toggle"
//         onClick={() => setOpen(!open)}
//         aria-expanded={open}
//         aria-label={open ? "Close menu" : "Open menu"}
//       >
//         {open ? <IconX size={24} /> : <IconMenu2 size={24} />}
//       </button>

//       {/* Mobile panel */}
//       {open && (
//         <div className="nav-mobile-panel">
//           <ul>
//             {links.map((link) => (
//               <li key={link.href}>
//                 <Link
//                   href={link.href}
//                   className={isActive(link.href) ? "nav-link--active" : ""}
//                   onClick={() => setOpen(false)}
//                 >
//                   {link.label}
//                 </Link>
//               </li>
//             ))}
//             <li>
//               <Link href="/contact" className="nav-cta" onClick={() => setOpen(false)}>
//                 Book Now
//               </Link>
//             </li>
//           </ul>
//         </div>
//       )}
//     </nav>
//   );
// }

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef } from "react";

const links = [
  { href: "/", label: "Cars" },
  { href: "/services", label: "Services" },
  { href: "/school", label: "Driving School" },
  { href: "/licenses", label: "Licenses" },
  { href: "/contact", label: "Contact" },
];

export default function Nav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef<HTMLElement>(null);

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

  // Close on route change
  useEffect(() => { setOpen(false); }, [pathname]);

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  }

  return (
    <>
      <nav
        ref={navRef}
        style={{ boxShadow: scrolled ? "0 1px 0 rgba(255,255,255,0.04), 0 4px 24px rgba(0,0,0,0.3)" : "none" }}
      >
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
          aria-controls="mobile-nav-panel"
          aria-label={open ? "Close menu" : "Open menu"}
        >
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
            {open ? (
              <>
                <line x1="4" y1="4" x2="18" y2="18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
                <line x1="18" y1="4" x2="4" y2="18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
              </>
            ) : (
              <>
                <line x1="3" y1="6.5" x2="19" y2="6.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
                <line x1="3" y1="11" x2="19" y2="11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
                <line x1="3" y1="15.5" x2="14" y2="15.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
              </>
            )}
          </svg>
        </button>

        {/* Mobile panel */}
        {open && (
          <div className="nav-mobile-panel" id="mobile-nav-panel">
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
              <li style={{ marginTop: "0.5rem" }}>
                <Link href="/contact" className="nav-cta" onClick={() => setOpen(false)}
                  style={{ display: "inline-block" }}>
                  Book Now
                </Link>
              </li>
            </ul>
          </div>
        )}
      </nav>

      {/* Overlay to close mobile nav on outside click */}
      {open && (
        <div
          onClick={() => setOpen(false)}
          aria-hidden="true"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 99,
            background: "transparent",
          }}
        />
      )}
    </>
  );
}
