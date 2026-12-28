import type { Metadata } from "next";
import DashboardShell from "@/components/dashboard/DashboardShell";
import "./dashboard.css";

export const metadata: Metadata = {
  title: "Ignite RV Dashboard",
  robots: "noindex",
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="dashboard-root">
      <DashboardShell>{children}</DashboardShell>
    </div>
  );
}
