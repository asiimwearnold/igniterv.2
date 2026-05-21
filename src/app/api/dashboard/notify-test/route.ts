import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { notifyNewLead } from "@/lib/notifications";

export async function POST() {
  try {
    await requireAdmin();
    const result = await notifyNewLead({
      id: "test",
      type: "lead",
      role: "visitor",
      name: "Test Lead",
      phone: "+256772436362",
      message: "This is a test notification from Ignite RV dashboard.",
      status: "new",
      createdAt: new Date().toISOString(),
      source: "dashboard",
    });
    return NextResponse.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "Unauthorized" ? 401 : 403 });
  }
}
