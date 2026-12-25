import DashboardShell from "@/components/dashboard/DashboardShell";
import SellRequestsPanel from "@/components/dashboard/SellRequestsPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";
import AccessDenied from "@/components/dashboard/AccessDenied";

export default async function DashboardSellRequestsPage() {
  const access = await requireDashboardPage("sell_requests:view");
  if (!access.allowed) {
    return <AccessDenied label="Sell requests" backHref={access.home} />;
  }
  return (
    <DashboardShell>
      <SellRequestsPanel />
    </DashboardShell>
  );
}
