import type { Metadata } from "next";
import DashboardShell from "@/components/dashboard/DashboardShell";
import { getSessionAgent } from "@/lib/auth";
import { getBandBackdrop } from "@/lib/band-backdrop";
import "./dashboard.css";
import "./board.css";
import "./kit.css";
import "./gauge.css";
import "./band.css";

export const metadata: Metadata = {
  title: "Ignite RV Dashboard",
  robots: "noindex",
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The band's gauge theme is stored per agent and the backdrop photo is one
  // shared card background set by an admin. Reading both here, on the server,
  // means the first paint is already the right band instead of flashing the
  // default one. /dashboard/login has no session: null is fine.
  const [me, band] = await Promise.all([getSessionAgent(), getBandBackdrop()]);
  return (
    <div className="dashboard-root">
      <DashboardShell
        initialTheme={me?.theme}
        initialBackdrop={band ? { url: band.url, focus: band.focus } : null}
      >
        {children}
      </DashboardShell>
    </div>
  );
}
