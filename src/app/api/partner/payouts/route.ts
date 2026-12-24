import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { requireProvider } from "@/lib/provider-auth";
import { getPayoutsByProvider } from "@/lib/payouts-store";

/** GET — this reseller's payout statements (gross, commission, net, due date). */
export async function GET() {
  try {
    const provider = await requireProvider();
    if (provider.kind !== "equipment_reseller") throw new Error("Forbidden");
    return NextResponse.json(await getPayoutsByProvider(provider.id));
  } catch (e) {
    return apiError(e);
  }
}
