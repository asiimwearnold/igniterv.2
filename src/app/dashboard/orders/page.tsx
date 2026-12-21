import DashboardShell from "@/components/dashboard/DashboardShell";
import OrdersPanel from "@/components/dashboard/OrdersPanel";

export default function DashboardOrdersPage() {
  return (
    <DashboardShell>
      <OrdersPanel />
    </DashboardShell>
  );
}
