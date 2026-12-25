import DashboardShell from "@/components/dashboard/DashboardShell";
import PaymentsPanel from "@/components/dashboard/PaymentsPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";
import AccessDenied from "@/components/dashboard/AccessDenied";

export default async function DashboardPaymentsPage() {
  const access = await requireDashboardPage("payments:view");
  if (!access.allowed) {
    return <AccessDenied label="Payments" backHref={access.home} />;
  }
  return (
    <DashboardShell>
      <PaymentsPanel />
    </DashboardShell>
  );
}
