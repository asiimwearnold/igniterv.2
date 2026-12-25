import { NextResponse } from "next/server";
import { getLicenseApplications, updateLicenseStage } from "@/lib/store";
import { requirePermission } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { licenseStageSchema } from "@/lib/validation";

export async function GET() {
  try {
    await requirePermission("licences", "view");
    return NextResponse.json(await getLicenseApplications());
  } catch (e) {
    return apiError(e);
  }
}

export async function PATCH(request: Request) {
  try {
    const agent = await requirePermission("licences", "edit");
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
    await logAudit(agent, `license.${updated.stage}`, "license", updated.id);
    return NextResponse.json(updated);
  } catch (e) {
    return apiError(e);
  }
}
