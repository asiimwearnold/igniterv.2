import { NextResponse } from "next/server";
import { addHostApplication } from "@/lib/host-store";
import { addSubmission } from "@/lib/store";
import { getSessionCustomer } from "@/lib/customer-auth";
import { getPlan } from "@/data/rental-plans";
import { formatRate, formatUGX } from "@/lib/pricing";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { hostApplicationSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const gate = rateLimit(`form:host_apply:${clientKey(request)}`, 20, 10 * 60 * 1000);
    if (!gate.ok) return tooManyRequests(gate.retryAfterSeconds);
    const body = await request.json();
    const parsed = hostApplicationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid application" },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const sessionCustomer = await getSessionCustomer().catch(() => null);
    const plan = getPlan(d.planId);

    const application = await addHostApplication({
      customerId: sessionCustomer?.id,
      ownerName: d.ownerName,
      phone: d.phone,
      email: d.email || sessionCustomer?.email || undefined,
      planId: d.planId,
      carName: d.carName,
      carYear: d.carYear,
      carCategory: d.carCategory,
      carCondition: d.carCondition ?? "used",
      expectedDailyRate: d.expectedDailyRate,
      hasInsurance: d.hasInsurance,
      notes: d.notes || undefined,
    });

    await addSubmission({
      type: "host_application",
      role: "fleet_client",
      customerId: sessionCustomer?.id,
      name: d.ownerName,
      phone: d.phone,
      email: d.email || sessionCustomer?.email || undefined,
      message: `Wants to rent out ${d.carName} on the ${plan?.name ?? d.planId} plan (~${formatRate(d.expectedDailyRate)}).`,
      metadata: {
        hostApplicationId: application.id,
        plan: plan?.name ?? d.planId,
        monthlyFee: plan ? formatUGX(plan.monthlyFee) : "",
        commission: plan ? `${plan.commissionPct}%` : "",
        car: d.carName,
        rate: formatRate(d.expectedDailyRate),
      },
      source: "website",
    });

    return NextResponse.json(
      {
        success: true,
        id: application.id,
        reference: application.id.slice(0, 8).toUpperCase(),
      },
      { status: 201 },
    );
  } catch (err) {
    console.error("[hosts] Failed to create application:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
