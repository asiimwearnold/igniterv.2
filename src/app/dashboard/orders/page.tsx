import DashboardShell from "@/components/dashboard/DashboardShell";
import OrdersPanel from "@/components/dashboard/OrdersPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";
import AccessDenied from "@/components/dashboard/AccessDenied";

export default async function DashboardOrdersPage() {
  const access = await requireDashboardPage("orders:view");
  if (!access.allowed) {
    return <AccessDenied label="Orders" backHref={access.home} />;
  }
  return (
    <DashboardShell>
      <OrdersPanel />
    </DashboardShell>
  );
}
