"use client";

import { IconDownload } from "@tabler/icons-react";

/** Opens the install flow (native prompt when available, guidance otherwise). */
export default function InstallAppButton() {
  return (
    <button
      type="button"
      className="footer-install-btn pwa-install-btn"
      onClick={() => window.dispatchEvent(new Event("igniterv:install"))}
    >
      <IconDownload size={14} aria-hidden /> Install app
    </button>
  );
}
