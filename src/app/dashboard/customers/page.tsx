import DashboardShell from "@/components/dashboard/DashboardShell";
import CustomersPanel from "@/components/dashboard/CustomersPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";
import AccessDenied from "@/components/dashboard/AccessDenied";

export default async function DashboardCustomersPage() {
  const access = await requireDashboardPage("customers:view");
  if (!access.allowed) {
    return <AccessDenied label="Customers" backHref={access.home} />;
  }
  return (
    <DashboardShell>
      <CustomersPanel />
    </DashboardShell>
  );
}
