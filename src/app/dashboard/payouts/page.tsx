import DashboardShell from "@/components/dashboard/DashboardShell";
import PayoutsPanel from "@/components/dashboard/PayoutsPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";
import AccessDenied from "@/components/dashboard/AccessDenied";

export default async function DashboardPayoutsPage() {
  const access = await requireDashboardPage("payouts:view");
  if (!access.allowed) {
    return <AccessDenied label="Payouts" backHref={access.home} />;
  }
  return (
    <DashboardShell>
      <PayoutsPanel />
    </DashboardShell>
  );
}
