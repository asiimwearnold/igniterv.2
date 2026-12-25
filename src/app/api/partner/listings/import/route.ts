import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { requireProvider } from "@/lib/provider-auth";
import { addSubmission } from "@/lib/store";
import { addSellRequests } from "@/lib/sell-store";
import { formatUGX } from "@/lib/pricing";
import { specById } from "@/lib/imports/specs";
import { parseWorkbook, readUploadedFile } from "@/lib/imports/xlsx";
import { rowToResellerListing } from "@/lib/imports/mappers";

/** POST — bulk import a reseller's part inventory from an .xlsx file. */
export async function POST(request: Request) {
  try {
    const provider = await requireProvider();
    if (provider.kind !== "equipment_reseller") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (provider.status !== "approved") {
      return NextResponse.json(
        {
          error:
            "Your reseller account is still under review. You can import listings as soon as it is approved.",
        },
        { status: 403 },
      );
    }

    const spec = specById("reseller-inventory");
    if (!spec) return NextResponse.json({ error: "Unknown import type" }, { status: 400 });

    const buffer = await readUploadedFile(request);
    const rows = await parseWorkbook(buffer, spec);

    const errors: { row: number; column: string; message: string }[] = [];
    const seenNames = new Set<string>();
    const inputs: Parameters<typeof addSellRequests>[0] = [];

    for (const row of rows) {
      const mapped = rowToResellerListing(row.values);
      if (!mapped.ok) {
        errors.push({ row: row.n, column: "", message: mapped.error });
        continue;
      }
      const d = mapped.data;
      const nameKey = d.name.trim().toLowerCase();
      if (seenNames.has(nameKey)) {
        errors.push({ row: row.n, column: "Item name", message: "Duplicate item name in this file." });
        continue;
      }
      seenNames.add(nameKey);
      inputs.push({
        kind: "equipment",
        name: d.name,
        category: d.category,
        condition: d.condition,
        brand: d.brand,
        partNumber: d.partNumber,
        vehicleType: d.vehicleType,
        vehicleMake: d.vehicleMake,
        vehicleModel: d.vehicleModel,
        yearFrom: d.yearFrom,
        yearTo: d.yearTo,
        importDate: d.importDate,
        countryOfOrigin: d.countryOfOrigin,
        warranty: d.warranty,
        priceValue: d.priceValue,
        price: formatUGX(d.priceValue),
        stock: d.stock ?? 1,
        description: d.description,
        sellerName: provider.businessName,
        phone: provider.phone,
        email: provider.email,
        customerId: provider.customerId,
        providerId: provider.id,
      });
    }

    if (errors.length) {
      return NextResponse.json(
        { error: "Some rows could not be imported.", errors, created: 0 },
        { status: 400 },
      );
    }

    const created = await addSellRequests(inputs);
    await addSubmission({
      type: "sell_item",
      role: "partner",
      customerId: provider.customerId,
      name: provider.contactName,
      phone: provider.phone,
      email: provider.email,
      message: `Reseller ${provider.businessName} imported ${created.length} listing(s) from an Excel file.`,
      metadata: {
        providerId: provider.id,
        count: String(created.length),
        source: "excel-import",
      },
      source: "dashboard",
    });

    return NextResponse.json({ created: created.length, errors: [] }, { status: 201 });
  } catch (e) {
    return apiError(e);
  }
}
