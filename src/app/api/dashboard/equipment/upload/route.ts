import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { requirePermission } from "@/lib/auth";
import { updateEquipmentImage } from "@/lib/equipment-store";
import { revalidateListingCaches } from "@/lib/revalidate";

export async function POST(request: Request) {
  try {
    await requirePermission("equipment", "edit");
    const form = await request.formData();
    const file = form.get("file") as File | null;
    const itemId = form.get("itemId") as string | null;

    if (!file || !itemId) {
      return NextResponse.json({ error: "Missing file or itemId" }, { status: 400 });
    }

    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      return NextResponse.json({ error: "Invalid file type" }, { status: 400 });
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "File too large (max 5MB)" }, { status: 400 });
    }

    const ext = file.type.split("/")[1] === "jpeg" ? "jpg" : file.type.split("/")[1];
    const filename = `${itemId}-${Date.now()}.${ext}`;
    const uploadDir = path.join(process.cwd(), "public", "uploads", "equipment");
    await fs.mkdir(uploadDir, { recursive: true });

    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(path.join(uploadDir, filename), buffer);

    const imageUrl = `/uploads/equipment/${filename}`;
    const item = await updateEquipmentImage(itemId, imageUrl);
    if (!item) {
      return NextResponse.json({ error: "Equipment not found" }, { status: 404 });
    }

    revalidateListingCaches();
    return NextResponse.json({ imageUrl, item });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500 },
    );
  }
}
