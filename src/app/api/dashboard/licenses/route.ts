import { NextResponse } from "next/server";
import { getLicenseApplications, updateLicenseStage } from "@/lib/store";
import { requireAgent } from "@/lib/auth";
import { licenseStageSchema } from "@/lib/validation";

export async function GET() {
  try {
    await requireAgent();
    return NextResponse.json(await getLicenseApplications());
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "Unauthorized" ? 401 : 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    await requireAgent();
    const body = await request.json();
    const parsed = licenseStageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid data" }, { status: 400 });
    }
    const updated = await updateLicenseStage(
      parsed.data.id,
      parsed.data.stage,
      parsed.data.notes,
    );
    if (!updated) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "Unauthorized" ? 401 : 500 });
  }
}
