import { NextResponse } from "next/server";
import { getCars } from "@/lib/cars-store";

export async function GET() {
  try {
    const cars = await getCars();
    return NextResponse.json(cars);
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
