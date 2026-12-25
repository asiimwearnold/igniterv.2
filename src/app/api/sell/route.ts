import { NextResponse } from "next/server";
import { addSellRequest } from "@/lib/sell-store";
import { addSubmission } from "@/lib/store";
import { getSessionCustomer } from "@/lib/customer-auth";
import { getProviderByCustomerId } from "@/lib/providers-store";
import { formatRate, formatUGX } from "@/lib/pricing";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { sellRequestSchema } from "@/lib/validation";
import { sellPaymentOptionLabels } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const gate = rateLimit(`form:sell:${clientKey(request)}`, 20, 10 * 60 * 1000);
    if (!gate.ok) return tooManyRequests(gate.retryAfterSeconds);
    const body = await request.json();
    const parsed = sellRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid listing request" },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const sessionCustomer = await getSessionCustomer().catch(() => null);
    // A signed-in approved equipment reseller's part listings are attributed to
    // their partner account (shows in the reseller portal + earns payouts).
    const linkedProvider = sessionCustomer
      ? await getProviderByCustomerId(sessionCustomer.id).catch(() => null)
      : null;
    const providerId =
      d.kind === "equipment" &&
      linkedProvider?.status === "approved" &&
      linkedProvider.kind === "equipment_reseller"
        ? linkedProvider.id
        : undefined;
    const rentable = d.kind === "car" && Boolean(d.openToRent);
    const record = await addSellRequest({
      kind: d.kind,
      name: d.name,
      category: d.category,
      condition: d.condition,
      year: d.year,
      brand: d.brand || undefined,
      partNumber: d.partNumber || undefined,
      vehicleType: d.vehicleType || undefined,
      vehicleMake: d.vehicleMake || undefined,
      vehicleModel: d.vehicleModel || undefined,
      yearFrom: d.yearFrom,
      yearTo: d.yearTo,
      importDate: d.importDate || undefined,
      countryOfOrigin: d.countryOfOrigin || undefined,
      warranty: d.warranty || undefined,
      priceValue: d.priceValue,
      price: formatUGX(d.priceValue),
      openToRent: rentable || undefined,
      dailyRate: rentable ? d.dailyRate : undefined,
      description: d.description || undefined,
      imageUrl: d.imageUrl || undefined,
      imageUrls: d.imageUrls?.length ? d.imageUrls : undefined,
      sellerName: d.sellerName,
      phone: d.phone,
      email: d.email || sessionCustomer?.email || undefined,
      customerId: sessionCustomer?.id,
      providerId,
      swapFor: d.swapFor,
      swapBudget: d.swapBudget,
      paymentOptions: d.paymentOptions,
    });

    const paymentLabel = (d.paymentOptions ?? ["cash"])
      .map((p) => sellPaymentOptionLabels[p as keyof typeof sellPaymentOptionLabels] ?? p)
      .join(", ");

    await addSubmission({
      type: "sell_item",
      role: "customer",
      customerId: sessionCustomer?.id,
      name: d.sellerName,
      phone: d.phone,
      email: d.email || sessionCustomer?.email || undefined,
      message:
        d.kind === "swap"
          ? `Wants to swap a car: ${d.name} for ${d.swapFor}${
              d.swapBudget ? ` with ${formatUGX(d.swapBudget)} on top` : ""
            }. Payment: ${paymentLabel}.`
          : `Wants to sell ${d.kind === "car" ? "a car" : "a part / accessory"}: ${
              d.name
            } asking ${formatUGX(d.priceValue)}${
              rentable && d.dailyRate
                ? ` (also open to rent at ${formatRate(d.dailyRate)})`
                : ""
            }.`,
      metadata: {
        sellRequestId: record.id,
        kind: d.kind,
        item: d.name,
        price: formatUGX(d.priceValue),
        swapFor: d.swapFor ?? "",
        paymentOptions: d.paymentOptions?.join(", ") ?? "",
      },
      source: "website",
    });

    return NextResponse.json(
      {
        success: true,
        id: record.id,
        reference: record.id.slice(0, 8).toUpperCase(),
      },
      { status: 201 },
    );
  } catch (err) {
    console.error("[sell] Failed to create sell request:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
