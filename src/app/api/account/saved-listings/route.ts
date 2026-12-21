import { NextResponse } from "next/server";
import { requireCustomer } from "@/lib/customer-auth";
import {
  addSavedListing,
  getSavedListings,
  removeSavedListing,
} from "@/lib/account-store";
import { getCarById } from "@/lib/cars-store";
import { getEquipmentById } from "@/lib/equipment-store";
import { savedListingSchema } from "@/lib/validation";

export async function GET() {
  try {
    const customer = await requireCustomer();
    return NextResponse.json(await getSavedListings(customer.id));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const customer = await requireCustomer();
    const body = await request.json();
    const parsed = savedListingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    const exists =
      parsed.data.kind === "car"
        ? await getCarById(parsed.data.listingId)
        : await getEquipmentById(parsed.data.listingId);
    if (!exists) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }
    const saved = await addSavedListing(
      customer.id,
      parsed.data.listingId,
      parsed.data.kind,
    );
    return NextResponse.json({ saved }, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : 500 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const customer = await requireCustomer();
    const { searchParams } = new URL(request.url);
    const listingId = searchParams.get("listingId");
    if (!listingId) {
      return NextResponse.json({ error: "Missing listingId" }, { status: 400 });
    }
    await removeSavedListing(customer.id, listingId);
    return NextResponse.json({ success: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : 500 },
    );
  }
}
