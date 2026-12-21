import { NextResponse } from "next/server";
import { addSellRequest } from "@/lib/sell-store";
import { addSubmission } from "@/lib/store";
import { getSessionCustomer } from "@/lib/customer-auth";
import { formatRate, formatUGX } from "@/lib/pricing";
import { sellRequestSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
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
      sellerName: d.sellerName,
      phone: d.phone,
      email: d.email || sessionCustomer?.email || undefined,
      customerId: sessionCustomer?.id,
    });

    await addSubmission({
      type: "sell_item",
      role: "customer",
      customerId: sessionCustomer?.id,
      name: d.sellerName,
      phone: d.phone,
      email: d.email || sessionCustomer?.email || undefined,
      message: `Wants to sell ${d.kind === "car" ? "a car" : "a part / accessory"}: ${d.name} — asking ${formatUGX(d.priceValue)}${
        rentable && d.dailyRate
          ? ` (also open to rent at ${formatRate(d.dailyRate)})`
          : ""
      }.`,
      metadata: {
        sellRequestId: record.id,
        kind: d.kind,
        item: d.name,
        price: formatUGX(d.priceValue),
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
