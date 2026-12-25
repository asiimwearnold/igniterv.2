import DashboardShell from "@/components/dashboard/DashboardShell";
import AuditPanel from "@/components/dashboard/AuditPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";
import AccessDenied from "@/components/dashboard/AccessDenied";

export default async function AuditPage() {
  const access = await requireDashboardPage("audit:view");
  if (!access.allowed) {
    return <AccessDenied label="Audit" backHref={access.home} />;
  }
  return (
    <DashboardShell>
      <AuditPanel />
    </DashboardShell>
  );
}
