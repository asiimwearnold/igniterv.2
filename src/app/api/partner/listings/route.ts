import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { requireProvider } from "@/lib/provider-auth";
import { addSubmission } from "@/lib/store";
import {
  deleteEquipment,
  getEquipmentById,
  upsertEquipment,
} from "@/lib/equipment-store";
import { revalidateListingCaches } from "@/lib/revalidate";
import {
  addSellRequest,
  deleteSellRequest,
  getSellRequestById,
  getSellRequests,
  updateSellRequestDetails,
  updateSellRequestStatus,
} from "@/lib/sell-store";
import { formatUGX } from "@/lib/pricing";
import type { SafeProvider } from "@/lib/providers-store";
import {
  resellerListingActionSchema,
  resellerListingSchema,
} from "@/lib/validation";

/** Reseller-only guard: equipment resellers own the Listings tab. */
function assertReseller(provider: SafeProvider) {
  if (provider.kind !== "equipment_reseller") throw new Error("Forbidden");
}

/** GET — this reseller's listings (pending, live, unpublished, rejected). */
export async function GET() {
  try {
    const provider = await requireProvider();
    assertReseller(provider);
    const all = await getSellRequests();
    return NextResponse.json(all.filter((r) => r.providerId === provider.id));
  } catch (e) {
    return apiError(e);
  }
}

/** POST — submit a new part/accessory listing for review. */
export async function POST(request: Request) {
  try {
    const provider = await requireProvider();
    assertReseller(provider);
    if (provider.status !== "approved") {
      return NextResponse.json(
        {
          error:
            "Your reseller account is still under review. You can submit listings as soon as it is approved.",
        },
        { status: 403 },
      );
    }
    const parsed = resellerListingSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid listing details" },
        { status: 400 },
      );
    }
    const d = parsed.data;
    const record = await addSellRequest({
      kind: "equipment",
      name: d.name,
      category: d.category,
      condition: d.condition,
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
      stock: d.stock ?? 1,
      description: d.description || undefined,
      imageUrls: d.imageUrls?.length ? d.imageUrls : undefined,
      imageUrl: d.imageUrls?.[0],
      sellerName: provider.businessName,
      phone: provider.phone,
      email: provider.email,
      customerId: provider.customerId,
      providerId: provider.id,
    });

    await addSubmission({
      type: "sell_item",
      role: "partner",
      customerId: provider.customerId,
      name: provider.contactName,
      phone: provider.phone,
      email: provider.email,
      message: `Reseller listing from ${provider.businessName}: ${d.name} — ${formatUGX(
        d.priceValue,
      )} × ${d.stock ?? 1}.`,
      metadata: {
        sellRequestId: record.id,
        kind: "equipment",
        item: d.name,
        price: formatUGX(d.priceValue),
        providerId: provider.id,
      },
      source: "dashboard",
    });

    return NextResponse.json({ request: record }, { status: 201 });
  } catch (e) {
    return apiError(e);
  }
}

/**
 * PATCH — reseller actions on their own listing:
 *   update    — price / stock / description (live listings sync to the storefront)
 *   unpublish — take a live listing offline
 *   delete    — remove a non-live listing
 */
export async function PATCH(request: Request) {
  try {
    const provider = await requireProvider();
    assertReseller(provider);
    const parsed = resellerListingActionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const d = parsed.data;
    const req = await getSellRequestById(d.id);
    if (!req || req.providerId !== provider.id) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    if (d.action === "update") {
      const patch: Parameters<typeof updateSellRequestDetails>[1] = {};
      if (d.priceValue !== undefined) {
        patch.priceValue = d.priceValue;
        patch.price = formatUGX(d.priceValue);
      }
      if (d.stock !== undefined) patch.stock = d.stock;
      if (d.description !== undefined) patch.description = d.description || undefined;

      if (req.status === "published" && req.publishedId) {
        const item = await getEquipmentById(req.publishedId);
        if (item) {
          await upsertEquipment({
            ...item,
            priceValue: d.priceValue ?? item.priceValue,
            price: d.priceValue !== undefined ? formatUGX(d.priceValue) : item.price,
            stock: d.stock !== undefined ? d.stock : item.stock,
            description: d.description ?? item.description,
          });
          revalidateListingCaches();
        }
      }
      const updated = await updateSellRequestDetails(req.id, patch);
      return NextResponse.json({ request: updated });
    }

    if (d.action === "unpublish") {
      if (req.status !== "published" || !req.publishedId) {
        return NextResponse.json(
          { error: "Only a live listing can be unpublished." },
          { status: 400 },
        );
      }
      const item = await getEquipmentById(req.publishedId);
      if (item) await upsertEquipment({ ...item, available: false });
      const updated = await updateSellRequestStatus(req.id, "unpublished");
      revalidateListingCaches();
      return NextResponse.json({ request: updated });
    }

    // delete
    if (req.status === "published") {
      return NextResponse.json(
        { error: "Unpublish this listing first, then delete it." },
        { status: 400 },
      );
    }
    if (req.publishedId) {
      await deleteEquipment(req.publishedId);
      revalidateListingCaches();
    }
    await deleteSellRequest(req.id);
    return NextResponse.json({ success: true });
  } catch (e) {
    return apiError(e);
  }
}
