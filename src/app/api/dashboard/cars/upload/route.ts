import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { requireAgent } from "@/lib/auth";
import { updateCarImage } from "@/lib/cars-store";
import { revalidateListingCaches } from "@/lib/revalidate";

export async function POST(request: Request) {
  try {
    await requireAgent();
    const form = await request.formData();
    const file = form.get("file") as File | null;
    const carId = form.get("carId") as string | null;

    if (!file || !carId) {
      return NextResponse.json({ error: "Missing file or carId" }, { status: 400 });
    }

    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      return NextResponse.json({ error: "Invalid file type" }, { status: 400 });
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "File too large (max 5MB)" }, { status: 400 });
    }

    const ext = file.type.split("/")[1] === "jpeg" ? "jpg" : file.type.split("/")[1];
    const filename = `${carId}-${Date.now()}.${ext}`;
    const uploadDir = path.join(process.cwd(), "public", "uploads", "cars");
    await fs.mkdir(uploadDir, { recursive: true });

    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(path.join(uploadDir, filename), buffer);

    const imageUrl = `/uploads/cars/${filename}`;
    const car = await updateCarImage(carId, imageUrl);
    if (!car) {
      return NextResponse.json({ error: "Car not found" }, { status: 404 });
    }

    revalidateListingCaches();
    return NextResponse.json({ imageUrl, car });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "Unauthorized" ? 401 : 500 });
  }
}
