import DashboardShell from "@/components/dashboard/DashboardShell";
import CallLogPanel from "@/components/dashboard/CallLogPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";
import AccessDenied from "@/components/dashboard/AccessDenied";

export default async function CallLogPage() {
  const access = await requireDashboardPage("calls:view");
  if (!access.allowed) {
    return <AccessDenied label="the call log" backHref={access.home} />;
  }
  return (
    <DashboardShell>
      <CallLogPanel />
    </DashboardShell>
  );
}
