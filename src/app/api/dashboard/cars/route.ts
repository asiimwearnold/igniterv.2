import { NextResponse } from "next/server";
import { deleteCar, getCars, upsertCar } from "@/lib/cars-store";
import { requireAgent } from "@/lib/auth";
import { carSchema } from "@/lib/validation";

export async function GET() {
  try {
    await requireAgent();
    return NextResponse.json(await getCars());
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "Unauthorized" ? 401 : 500 });
  }
}

export async function POST(request: Request) {
  try {
    await requireAgent();
    const body = await request.json();
    const parsed = carSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid car data" }, { status: 400 });
    }
    const car = await upsertCar(parsed.data);
    return NextResponse.json(car, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "Unauthorized" ? 401 : 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    await requireAgent();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
    const ok = await deleteCar(id);
    if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "Unauthorized" ? 401 : 500 });
  }
}
