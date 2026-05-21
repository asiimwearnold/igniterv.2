import { redirect } from "next/navigation";
import { getSessionAgent } from "@/lib/auth";
import DashboardShell from "@/components/dashboard/DashboardShell";
import SettingsPanel from "@/components/dashboard/SettingsPanel";

export default async function DashboardSettingsPage() {
  const agent = await getSessionAgent();
  if (!agent) {
    redirect("/dashboard/login");
  }
  return (
    <DashboardShell>
      <SettingsPanel />
    </DashboardShell>
  );
}
