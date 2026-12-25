import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { getProviderById, setProviderSubscription } from "@/lib/providers-store";
import { providerSubscriptionSchema } from "@/lib/validation";

/** PATCH — activate or cancel a mechanic's "Direct" subscription. */
export async function PATCH(request: Request) {
  try {
    const agent = await requirePermission("partners", "edit");
    const parsed = providerSubscriptionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const provider = await getProviderById(parsed.data.id);
    if (!provider) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }
    if (provider.kind !== "mechanic") {
      return NextResponse.json({ error: "Only mechanics have a subscription" }, { status: 400 });
    }

    const activating = parsed.data.action === "activate";
    const months = parsed.data.months ?? 1;
    const end = new Date();
    end.setMonth(end.getMonth() + months);
    const subscription = activating
      ? {
          plan: "direct" as const,
          status: "active" as const,
          startedAt: provider.subscription?.startedAt ?? new Date().toISOString(),
          currentPeriodEnd: end.toISOString(),
        }
      : undefined;

    const updated = await setProviderSubscription(provider.id, subscription);
    await logAudit(
      agent,
      activating ? "provider.subscription.activate" : "provider.subscription.cancel",
      "provider",
      provider.id,
      activating ? { months: String(months) } : undefined,
    );
    return NextResponse.json({ provider: updated });
  } catch (e) {
    return apiError(e);
  }
}
