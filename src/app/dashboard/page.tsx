import TodayPanel from "@/components/dashboard/TodayPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";

export default async function DashboardPage() {
  await requireDashboardPage(null);
  return (
          <TodayPanel />
  );
}
