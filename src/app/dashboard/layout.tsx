import type { Metadata } from "next";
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
  return <div className="dashboard-root">{children}</div>;
}
