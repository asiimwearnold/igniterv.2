import BoardPanel from "@/components/dashboard/BoardPanel";
import { requireDashboardPage } from "@/lib/dashboard-guard";
import AccessDenied from "@/components/dashboard/AccessDenied";

/**
 * System-wide work board. Any signed-in staff member may open it: the board
 * payload only contains the queues their role can view (see the API route), so
 * a sales agent sees their lead pipeline and an ops agent sees operations.
 */
export default async function DashboardBoardPage() {
  const access = await requireDashboardPage(null);
  if (!access.allowed) {
    return <AccessDenied label="Task board" backHref={access.home} />;
  }
  return <BoardPanel />;
}
