import { NextResponse } from "next/server";
import { requireCustomer } from "@/lib/customer-auth";
import {
  addSavedSearch,
  getSavedSearches,
  removeSavedSearch,
} from "@/lib/account-store";
import { savedSearchSchema } from "@/lib/validation";

export async function GET() {
  try {
    const customer = await requireCustomer();
    return NextResponse.json(await getSavedSearches(customer.id));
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
    const parsed = savedSearchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid search" },
        { status: 400 },
      );
    }
    const search = await addSavedSearch(customer.id, parsed.data);
    return NextResponse.json({ search }, { status: 201 });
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
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing id" }, { status: 400 });
    }
    await removeSavedSearch(customer.id, id);
    return NextResponse.json({ success: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : 500 },
    );
  }
}
