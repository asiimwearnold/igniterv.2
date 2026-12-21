import { NextResponse } from "next/server";
import { addLicenseApplication } from "@/lib/store";
import { getSessionCustomer } from "@/lib/customer-auth";
import { licenseApplicationSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = licenseApplicationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid application" }, { status: 400 });
    }

    const { name, phone, email, nationalId, licenseType } = parsed.data;
    const sessionCustomer = await getSessionCustomer().catch(() => null);

    const app = await addLicenseApplication({
      customerId: sessionCustomer?.id,
      name,
      phone,
      email: email || sessionCustomer?.email || undefined,
      nationalId,
      licenseType,
      documents: {
        nationalId: false,
        passportPhotos: false,
        medicalCertificate: false,
        learnerPermit: false,
      },
    });

    return NextResponse.json(
      { success: true, id: app.id, stage: app.stage },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
