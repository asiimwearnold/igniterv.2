import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { apiError } from "@/lib/api";
import { logAudit } from "@/lib/audit";
import { deleteCar, getCarById, upsertCar } from "@/lib/cars-store";
import { deleteEquipment, getEquipmentById, upsertEquipment } from "@/lib/equipment-store";
import { syncTicket } from "@/lib/tickets";
import { publishStatusChange } from "@/lib/comms/status-events";
import {
  buildInspection,
  evaluateInspection,
  inspectionGateError,
  inspectionGradeLabels,
  type InspectionEvaluation,
} from "@/lib/inspection-standard";
import {
  deleteSellRequest,
  getSellRequestById,
  getSellRequests,
  updateSellRequestStatus,
} from "@/lib/sell-store";
import {
  equipmentCategoryLabels,
  type CarCategory,
  type EquipmentCategory,
  type InspectionReport,
  type ListingMode,
  type SellRequestKind,
} from "@/lib/types";
import { sellRequestActionSchema } from "@/lib/validation";
import { formatRate } from "@/lib/pricing";
import { revalidateListingCaches } from "@/lib/revalidate";

const CAR_CATEGORIES: CarCategory[] = ["suv", "sedan", "truck", "bike"];
const EQUIPMENT_CATEGORIES = Object.keys(
  equipmentCategoryLabels,
) as EquipmentCategory[];

const DEFAULT_CAR_IMAGE =
  "/uploads/seed/1502877338535-766e1452684a.jpg";
const DEFAULT_EQUIPMENT_IMAGE = "/uploads/equipment/part-generic.svg";

/** Take a published listing off the storefront without deleting it. */
async function takeListingOffline(kind: SellRequestKind, publishedId: string) {
  if (kind === "car") {
    const car = await getCarById(publishedId);
    if (car) await upsertCar({ ...car, available: false });
  } else if (kind === "equipment") {
    const item = await getEquipmentById(publishedId);
    if (item) await upsertEquipment({ ...item, available: false });
  }
}

export async function GET() {
  try {
    await requirePermission("sell_requests", "view");
    return NextResponse.json(await getSellRequests());
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Unauthorized" ? 401 : msg === "Forbidden" ? 403 : 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const agent = await requirePermission("sell_requests", "edit");
    const body = await request.json();
    const parsed = sellRequestActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const req = await getSellRequestById(parsed.data.id);
    if (!req) {
      return NextResponse.json({ error: "Sell request not found" }, { status: 404 });
    }

    if (parsed.data.action === "unpublish") {
      if (req.status !== "published" || !req.publishedId) {
        return NextResponse.json(
          { error: "Only a published request can be unpublished." },
          { status: 400 },
        );
      }
      await takeListingOffline(req.kind, req.publishedId);
      const updated = await updateSellRequestStatus(req.id, "unpublished");
      await syncTicket("sellRequestId", req.id, "closed", "Unpublished from marketplace");
      await logAudit(agent, "sell_request.unpublish", "sell_request", req.id, {
        publishedId: req.publishedId,
      });
      await publishStatusChange({
        entityType: "listing",
        entityId: req.id,
        from: req.status,
        to: "unpublished",
        actorId: agent.id,
      });
      revalidateListingCaches();
      return NextResponse.json({ request: updated });
    }

    if (parsed.data.action === "close") {
      if (req.kind !== "swap") {
        return NextResponse.json(
          { error: "Only a swap request can be marked handled." },
          { status: 400 },
        );
      }
      if (req.status !== "pending") {
        return NextResponse.json(
          { error: "Only a pending swap request can be marked handled." },
          { status: 400 },
        );
      }
      const updated = await updateSellRequestStatus(
        req.id,
        "closed",
        undefined,
        undefined,
        parsed.data.note,
      );
      await syncTicket("sellRequestId", req.id, "closed", parsed.data.note ?? "Swap handled");
      await logAudit(
        agent,
        "sell_request.close",
        "sell_request",
        req.id,
        parsed.data.note ? { note: parsed.data.note } : undefined,
      );
      return NextResponse.json({ request: updated });
    }

    if (parsed.data.action === "reject") {
      if (req.status === "published") {
        return NextResponse.json(
          { error: "Unpublish this listing before rejecting the request." },
          { status: 400 },
        );
      }
      const updated = await updateSellRequestStatus(
        req.id,
        "rejected",
        undefined,
        undefined,
        parsed.data.note,
      );
      await syncTicket("sellRequestId", req.id, "closed", parsed.data.note ?? "Rejected");
      await logAudit(
        agent,
        "sell_request.reject",
        "sell_request",
        req.id,
        parsed.data.note ? { note: parsed.data.note } : undefined,
      );
      await publishStatusChange({
        entityType: "listing",
        entityId: req.id,
        from: req.status,
        to: "rejected",
        actorId: agent.id,
        meta: parsed.data.note ? { note: parsed.data.note } : undefined,
      });
      return NextResponse.json({ request: updated });
    }

    if (req.status === "published") {
      return NextResponse.json({ error: "Already published" }, { status: 400 });
    }

    if (req.kind === "swap") {
      return NextResponse.json(
        {
          error:
            "Swap requests are handled by the team, not published to the marketplace.",
        },
        { status: 400 },
      );
    }

    // Inspection gate: no car goes live without a passing Ignite RV inspection.
    // Parts & accessories are not inspected.
    let inspection: InspectionReport | undefined;
    let evaluation: InspectionEvaluation | undefined;
    if (req.kind === "car" && parsed.data.inspection) {
      const report = buildInspection(parsed.data.inspection);
      evaluation = evaluateInspection(report);
      if (!evaluation.ok) {
        return NextResponse.json(
          { error: inspectionGateError(evaluation), evaluation },
          { status: 400 },
        );
      }
      inspection = report;
    } else if (req.kind === "car") {
      return NextResponse.json(
        {
          error:
            "Inspection is required before a car can be published: record the checklist results in the publish form.",
        },
        { status: 400 },
      );
    }

    const suffix = req.id.slice(0, 6);
    const rentable = Boolean(req.openToRent && req.dailyRate && req.dailyRate > 0);
    const listingMode: ListingMode = rentable ? "sale_and_rent" : "sale";
    const highlights = [
      `Listed by ${req.sellerName} through the Ignite RV marketplace`,
      "Inspect before purchase at our Nakawa showroom",
      req.condition === "new" ? "Brand new" : "Pre-owned",
    ];
    if (rentable && req.dailyRate) {
      highlights.push(`Available to rent from ${formatRate(req.dailyRate)}`);
    }
    if (inspection && evaluation) {
      highlights.push(
        `Inspected ${inspection.score}/100: ${inspectionGradeLabels[evaluation.grade]}`,
      );
    }

    let publishedId: string;

    if (req.kind === "car") {
      const category: CarCategory = CAR_CATEGORIES.includes(
        req.category as CarCategory,
      )
        ? (req.category as CarCategory)
        : "sedan";
      publishedId = `car-${suffix}`;
      const specs = [
        req.year ? String(req.year) : "",
        category.toUpperCase(),
        req.condition === "new" ? "Brand New" : "Used",
      ].filter(Boolean);

      await upsertCar({
        id: publishedId,
        name: req.name,
        subtitle: req.year
          ? `${req.year} · ${category.toUpperCase()} · Marketplace listing`
          : `Marketplace listing · ${category.toUpperCase()}`,
        price: req.price,
        priceValue: req.priceValue,
        specs,
        condition: req.condition,
        category,
        imageUrl: req.imageUrl || DEFAULT_CAR_IMAGE,
        description:
          req.description ||
          `${req.name} listed for sale by ${req.sellerName} through the Ignite RV marketplace.`,
        highlights,
        listingMode,
        dailyRate: rentable ? req.dailyRate : undefined,
        inspection,
        available: true,
        featured: false,
      });
    } else {
      const category: EquipmentCategory = EQUIPMENT_CATEGORIES.includes(
        req.category as EquipmentCategory,
      )
        ? (req.category as EquipmentCategory)
        : "exterior";
      publishedId = `eq-${suffix}`;
      const years = [
        req.yearFrom ? String(req.yearFrom) : "",
        req.yearTo ? String(req.yearTo) : "",
      ]
        .filter(Boolean)
        .join("–");
      const fitment = [req.vehicleMake, req.vehicleModel, years]
        .filter(Boolean)
        .join(" · ");

      await upsertEquipment({
        id: publishedId,
        name: req.name,
        subtitle:
          [equipmentCategoryLabels[category], fitment]
            .filter(Boolean)
            .join(" · ") || `Seller listing · ${equipmentCategoryLabels[category]}`,
        category,
        condition: req.condition,
        brand: req.brand,
        partNumber: req.partNumber,
        vehicleType: req.vehicleType,
        vehicleMake: req.vehicleMake,
        vehicleModel: req.vehicleModel,
        yearFrom: req.yearFrom,
        yearTo: req.yearTo,
        importDate: req.importDate,
        countryOfOrigin: req.countryOfOrigin,
        warranty: req.warranty,
        price: req.price,
        priceValue: req.priceValue,
        specs: [
          req.condition === "new" ? "Brand New" : "Used",
          equipmentCategoryLabels[category],
          ...(fitment ? [`Fits ${fitment}`] : []),
        ],
        imageUrl: req.imageUrl || DEFAULT_EQUIPMENT_IMAGE,
        description:
          req.description ||
          `${req.name} listed by ${req.sellerName} through the Ignite RV marketplace.`,
        highlights: [
          `Listed by ${req.sellerName} through the Ignite RV parts store`,
          ...(fitment ? [`Fits ${fitment}`] : []),
          req.condition === "new" ? "Brand new" : "Pre-owned",
        ],
        stock: req.stock ?? 1,
        available: true,
        featured: false,
        providerId: req.providerId,
      });
    }

    const updated = await updateSellRequestStatus(
      req.id,
      "published",
      publishedId,
      inspection,
    );
    await syncTicket("sellRequestId", req.id, "qualified", "Published to marketplace");
    await logAudit(agent, "sell_request.publish", "sell_request", req.id, {
      publishedId,
      ...(evaluation ? { score: String(evaluation.score) } : {}),
    });
    await publishStatusChange({
      entityType: "listing",
      entityId: req.id,
      from: req.status,
      to: "published",
      actorId: agent.id,
    });
    revalidateListingCaches();
    return NextResponse.json({ request: updated, publishedId, evaluation });
  } catch (e) {
    return apiError(e);
  }
}

export async function DELETE(request: Request) {
  try {
    const agent = await requirePermission("sell_requests", "delete");
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
    const existing = await getSellRequestById(id);
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (existing.status === "published") {
      return NextResponse.json(
        { error: "Unpublish this listing before deleting the request." },
        { status: 400 },
      );
    }
    if (existing.publishedId) {
      if (existing.kind === "car") await deleteCar(existing.publishedId);
      else await deleteEquipment(existing.publishedId);
      revalidateListingCaches();
    }
    await deleteSellRequest(id);
    await logAudit(agent, "sell_request.delete", "sell_request", id, {
      name: existing.name,
    });
    return NextResponse.json({ success: true });
  } catch (e) {
    return apiError(e);
  }
}
