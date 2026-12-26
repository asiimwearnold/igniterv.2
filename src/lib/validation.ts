import { z } from "zod";
import { PURPOSES } from "./types";

export const purposeSchema = z.enum(PURPOSES);

export const listingModeSchema = z.enum(["sale", "rent", "sale_and_rent"]);

export const submissionSchema = z.object({
  type: z.enum([
    "lead",
    "enrollment",
    "car_inquiry",
    "test_drive",
    "financing",
    "trade_in",
    "fleet",
    "insurance",
    "license_help",
    "corporate_training",
    "rental_booking",
    "sell_item",
    "equipment_inquiry",
    "mechanic_booking",
    "host_application",
    "provider_application",
    "order",
  ]),
  name: z.string().min(2).max(120),
  phone: z.string().min(9).max(20),
  email: z.union([z.email(), z.literal("")]).optional(),
  message: z.string().max(2000).optional(),
  metadata: z.record(z.string(), z.string()).optional(),
});

export const statusUpdateSchema = z.object({
  id: z.string().min(1).max(80),
  status: z.enum(["new", "contacted", "qualified", "closed"]),
});

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export const agentCreateSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.email(),
  password: z.string().min(6),
  role: z.enum(["admin", "sales_agent", "ops_agent"]),
  phone: z.string().optional(),
});

const inspectionSchema = z.object({
  score: z.number().min(0).max(100),
  inspectedBy: z.string().min(2).max(80),
  inspectedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  items: z
    .array(z.object({ label: z.string().min(1).max(80), passed: z.boolean() }))
    .max(20),
  notes: z.string().max(1000).optional(),
});

export const carSchema = z.object({
  id: z.string().min(1).max(60),
  name: z.string().min(1).max(120),
  subtitle: z.string().max(200),
  price: z.string().max(40),
  priceValue: z.number().positive(),
  specs: z.array(z.string()).min(1).max(10),
  condition: z.enum(["new", "used"]),
  category: z.enum(["suv", "sedan", "truck"]),
  imageUrl: z.string().url().or(z.string().startsWith("/")),
  images: z.array(z.string()).optional(),
  videoUrl: z.string().optional(),
  description: z.string().max(1000).optional(),
  highlights: z.array(z.string()).max(8).optional(),
  mileage: z.string().max(30).optional(),
  year: z.number().int().min(1990).max(2030).optional(),
  color: z.string().max(40).optional(),
  featured: z.boolean().optional(),
  available: z.boolean().optional(),
  listingMode: listingModeSchema.optional(),
  dailyRate: z.number().positive().optional(),
  weeklyRate: z.number().positive().optional(),
  rentalDeposit: z.number().min(0).optional(),
  inspection: inspectionSchema.optional(),
});

export const equipmentSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(120),
  subtitle: z.string().max(200),
  category: z.enum([
    "exterior",
    "lighting",
    "bumpers",
    "tyres",
    "wheel-caps",
    "engine-parts",
    "interior",
    "electronics",
    "tools",
    "car-care",
  ]),
  condition: z.enum(["new", "used"]),
  brand: z.string().max(80).optional(),
  partNumber: z.string().max(80).optional(),
  vehicleType: z.string().max(40).optional(),
  vehicleMake: z.string().max(40).optional(),
  vehicleModel: z.string().max(60).optional(),
  yearFrom: z.number().int().min(1980).max(2030).optional(),
  yearTo: z.number().int().min(1980).max(2030).optional(),
  importDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
    .optional(),
  countryOfOrigin: z.string().max(60).optional(),
  warranty: z.string().max(60).optional(),
  fitmentNotes: z.string().max(500).optional(),
  price: z.string().max(40),
  priceValue: z.number().positive(),
  specs: z.array(z.string()).min(1).max(10),
  imageUrl: z.string().url().or(z.string().startsWith("/")),
  images: z.array(z.string()).optional(),
  description: z.string().max(1000).optional(),
  highlights: z.array(z.string()).max(8).optional(),
  stock: z.number().int().min(0).optional(),
  featured: z.boolean().optional(),
  available: z.boolean().optional(),
});

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

export const bookingCreateSchema = z
  .object({
    kind: z.enum(["car_rental", "bike_rental", "equipment_rental"]),
    itemId: z.string().min(1).max(80),
    customerName: z.string().min(2).max(120),
    phone: z.string().min(9).max(20),
    email: z.union([z.email(), z.literal("")]).optional(),
    startDate: isoDate,
    endDate: isoDate,
    pickupLocation: z.string().max(160).optional(),
    notes: z.string().max(1000).optional(),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "End date must be on or after the start date",
    path: ["endDate"],
  });

export const bookingStatusSchema = z.object({
  id: z.string().min(1).max(80),
  status: z.enum(["pending", "confirmed", "active", "completed", "cancelled"]),
});

export const sellRequestSchema = z
  .object({
    kind: z.enum(["car", "equipment", "swap"]),
    name: z.string().min(2).max(120),
    category: z.string().min(1).max(40),
    condition: z.enum(["new", "used"]),
    year: z.number().int().min(1980).max(2030).optional(),
    brand: z.string().max(80).optional(),
    partNumber: z.string().max(80).optional(),
    vehicleType: z.string().max(40).optional(),
    vehicleMake: z.string().max(40).optional(),
    vehicleModel: z.string().max(60).optional(),
    yearFrom: z.number().int().min(1980).max(2030).optional(),
    yearTo: z.number().int().min(1980).max(2030).optional(),
    importDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
      .optional(),
    countryOfOrigin: z.string().max(60).optional(),
    warranty: z.string().max(60).optional(),
    priceValue: z.number().positive().max(10_000_000_000),
    openToRent: z.boolean().optional(),
    dailyRate: z.number().positive().optional(),
    description: z.string().max(1500).optional(),
    imageUrl: z
      .union([z.url(), z.string().startsWith("/"), z.literal("")])
      .optional(),
    /** Photos uploaded through the shared upload endpoint (phone sell flow). */
    imageUrls: z
      .array(z.string().startsWith("/api/uploads/").max(200))
      .max(6)
      .optional(),
    sellerName: z.string().min(2).max(120),
    phone: z.string().min(9).max(20),
    email: z.union([z.email(), z.literal("")]).optional(),
    swapFor: z.string().max(300).optional(),
    swapBudget: z.number().positive().max(10_000_000_000).optional(),
    paymentOptions: z
      .array(z.enum(["cash", "hire_purchase", "card"]))
      .min(1)
      .max(3)
      .optional(),
  })
  .refine((d) => !d.openToRent || (d.dailyRate && d.dailyRate > 0), {
    message: "Add a daily rate when open to rental",
    path: ["dailyRate"],
  })
  .refine(
    (d) => d.kind !== "swap" || Boolean(d.swapFor && d.swapFor.trim().length >= 3),
    {
      message: "Tell us what you want to swap for",
      path: ["swapFor"],
    },
  );

export const inspectionInputSchema = z.object({
  inspectedBy: z.string().min(2).max(80),
  inspectedAt: isoDate,
  items: z
    .array(z.object({ label: z.string().min(1).max(80), passed: z.boolean() }))
    .min(1)
    .max(20),
  notes: z.string().max(1000).optional(),
});

export const sellRequestActionSchema = z.object({
  id: z.string().min(1).max(80),
  action: z.enum(["publish", "reject", "unpublish", "close"]),
  inspection: inspectionInputSchema.optional(),
  note: z.string().max(500).optional(),
});

export const mechanicBookingSchema = z.object({
  mechanicId: z.string().max(80).optional(),
  customerName: z.string().min(2).max(120),
  phone: z.string().min(9).max(20),
  email: z.union([z.email(), z.literal("")]).optional(),
  vehicle: z.string().min(3).max(120),
  serviceType: z.string().min(2).max(80),
  preferredDate: isoDate,
  preferredTime: z.string().min(2).max(40),
  serviceLocation: z.enum(["drop_off", "pickup"]),
  notes: z.string().max(1000).optional(),
});

export const mechanicBookingStatusSchema = z.object({
  id: z.string().min(1).max(80),
  status: z.enum(["pending", "confirmed", "in_progress", "completed", "cancelled"]),
});

/** Partner (mechanic) response to a booking request: confirm or decline. */
export const mechanicBookingRespondSchema = z.object({
  id: z.string().min(1).max(80),
  action: z.enum(["confirm", "decline"]),
  quotedPrice: z.number().positive().max(100_000_000).optional(),
  note: z.string().max(500).optional(),
});

export const mechanicSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(2).max(120),
  garage: z.string().min(2).max(120),
  specialty: z.string().min(2).max(120),
  bio: z.string().max(600).optional(),
  services: z.array(z.string()).min(1).max(12),
  location: z.string().min(2).max(120),
  rating: z.number().min(0).max(5),
  reviews: z.number().int().min(0),
  jobsDone: z.number().int().min(0),
  priceFrom: z.number().positive(),
  phone: z.string().max(30).optional(),
  available: z.boolean().optional(),
  featured: z.boolean().optional(),
});

export const customerRegisterSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.email(),
  phone: z.string().min(9).max(20),
  password: z.string().min(8).max(100),
  purposes: z.array(purposeSchema).max(PURPOSES.length).optional(),
});

export const customerLoginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export const customerProfileSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  phone: z.string().min(9).max(20).optional(),
  purposes: z.array(purposeSchema).max(PURPOSES.length).optional(),
});

export const customerPasswordSchema = z.object({
  currentPassword: z.string().min(1).max(100),
  newPassword: z.string().min(8).max(100),
});

export const savedListingSchema = z.object({
  listingId: z.string().min(1).max(80),
  kind: z.enum(["car", "equipment"]),
});

export const savedSearchSchema = z.object({
  label: z.string().min(1).max(140),
  query: z.string().max(200).optional(),
  filters: z.record(z.string(), z.string()).optional(),
  href: z.string().min(1).max(500),
});

export const reviewSchema = z.object({
  targetType: z.enum(["listing", "mechanic"]),
  targetId: z.string().min(1).max(80),
  rating: z.number().int().min(1).max(5),
  title: z.string().max(120).optional(),
  body: z.string().min(2).max(1500),
});

export const orderCreateSchema = z
  .object({
    items: z
      .array(
        z.object({
          listingId: z.string().min(1).max(80),
          quantity: z.number().int().min(1).max(20),
        }),
      )
      .min(1)
      .max(20),
    fulfilment: z.enum(["pickup", "delivery"]),
    deliveryAddress: z.string().max(240).optional(),
    phone: z.string().min(9).max(20),
    notes: z.string().max(1000).optional(),
  })
  .refine(
    (d) =>
      d.fulfilment === "pickup" ||
      Boolean(d.deliveryAddress && d.deliveryAddress.trim().length >= 5),
    { message: "Delivery address is required", path: ["deliveryAddress"] },
  );

export const orderStatusSchema = z.object({
  id: z.string().min(1).max(80),
  status: z.enum(["requested", "confirmed", "ready", "completed", "cancelled"]),
});

export const paymentActionSchema = z.object({
  id: z.string().min(1).max(80),
  action: z.enum(["mark_paid", "refund"]),
});

// ── Reseller portal (equipment-only listings) & payouts ──

const optionalText = (max: number) =>
  z.union([z.string().max(max), z.literal("")]).optional();

const equipmentCategorySchema = z.enum([
  "exterior",
  "lighting",
  "bumpers",
  "tyres",
  "wheel-caps",
  "engine-parts",
  "interior",
  "electronics",
  "tools",
  "car-care",
]);

export const resellerListingSchema = z.object({
  name: z.string().min(2).max(120),
  category: equipmentCategorySchema,
  condition: z.enum(["new", "used"]),
  priceValue: z.number().positive().max(10_000_000_000),
  stock: z.number().int().min(1).max(500).optional(),
  brand: optionalText(80),
  partNumber: optionalText(80),
  vehicleType: optionalText(40),
  vehicleMake: optionalText(40),
  vehicleModel: optionalText(60),
  yearFrom: z.number().int().min(1980).max(2030).optional(),
  yearTo: z.number().int().min(1980).max(2030).optional(),
  importDate: z
    .union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"), z.literal("")])
    .optional(),
  countryOfOrigin: optionalText(60),
  warranty: optionalText(60),
  description: optionalText(1500),
  imageUrls: z
    .array(z.string().startsWith("/api/uploads/").max(200))
    .max(6)
    .optional(),
});

export const resellerListingActionSchema = z.object({
  id: z.string().min(1).max(80),
  action: z.enum(["update", "unpublish", "delete"]),
  priceValue: z.number().positive().max(10_000_000_000).optional(),
  stock: z.number().int().min(0).max(500).optional(),
  description: z.string().max(1500).optional(),
});

export const payoutActionSchema = z.object({
  id: z.string().min(1).max(80),
  action: z.enum(["approve", "mark_paid"]),
});

export const hostApplicationSchema = z.object({
  ownerName: z.string().min(2).max(120),
  phone: z.string().min(9).max(20),
  email: z.union([z.email(), z.literal("")]).optional(),
  planId: z.enum(["kickoff", "steady", "fleet", "managed"]),
  carName: z.string().min(2).max(120),
  carYear: z.number().int().min(1990).max(2030).optional(),
  carCategory: z.enum(["suv", "sedan", "truck", "bike"]),
  carCondition: z.enum(["new", "used"]).optional(),
  expectedDailyRate: z.number().positive().max(10_000_000),
  hasInsurance: z.boolean().optional(),
  notes: z.string().max(1000).optional(),
});

export const hostApplicationActionSchema = z.object({
  id: z.string().min(1).max(80),
  action: z.enum(["approve", "reject"]),
  inspection: inspectionInputSchema.optional(),
  note: z.string().max(500).optional(),
});

export const mechanicBookingUpdateSchema = z.object({
  id: z.string().min(1).max(80),
  status: z
    .enum(["pending", "confirmed", "in_progress", "completed", "cancelled"])
    .optional(),
  repairReport: z
    .object({
      summary: z.string().min(3).max(1000),
      parts: z.string().max(300).optional(),
      cost: z.number().min(0).max(1_000_000_000).optional(),
      inspection: inspectionInputSchema.optional(),
    })
    .optional(),
});

const providerKindSchema = z.enum([
  "mechanic",
  "equipment_reseller",
  "driving_instructor",
]);

export const providerRegisterSchema = z.object({
  kind: providerKindSchema,
  businessName: z.string().min(2).max(120),
  contactName: z.string().min(2).max(120),
  email: z.email(),
  phone: z.string().min(9).max(20),
  location: z.string().min(2).max(120),
  description: z.string().max(1000).optional(),
  services: z.array(z.string().min(1).max(80)).min(1).max(12),
  priceFrom: z.number().positive().max(100_000_000).optional(),
  password: z.string().min(8).max(100),
});

export const providerLoginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export const providerUpdateSchema = z.object({
  businessName: z.string().min(2).max(120),
  contactName: z.string().min(2).max(120),
  phone: z.string().min(9).max(20),
  location: z.string().min(2).max(120),
  description: z.string().max(1000).optional(),
  services: z.array(z.string().min(1).max(80)).min(1).max(12),
  priceFrom: z.number().positive().max(100_000_000).optional(),
  action: z.enum(["save", "resubmit"]).optional(),
});

export const providerActionSchema = z.object({
  id: z.string().min(1).max(80),
  action: z.enum(["approve", "reject"]),
  note: z.string().max(500).optional(),
});

/** Admin toggles a mechanic's "Direct" subscription. */
export const providerSubscriptionSchema = z.object({
  id: z.string().min(1).max(80),
  action: z.enum(["activate", "cancel"]),
  months: z.number().int().min(1).max(12).optional(),
});

// ── In-app voice calls (WebRTC signaling) ──

export const callCreateSchema = z.object({
  mechanicId: z.string().max(80).optional(),
  bookingId: z.string().max(80).optional(),
});

export const callSignalSchema = z.object({
  kind: z.enum(["offer", "answer", "ice"]),
  sdp: z.string().max(20000).optional(),
  candidate: z
    .object({
      candidate: z.string().max(5000),
      sdpMid: z.string().nullable().optional(),
      sdpMLineIndex: z.number().nullable().optional(),
      usernameFragment: z.string().nullable().optional(),
    })
    .optional(),
});

export const staffCallCreateSchema = z.object({
  customerId: z.string().min(1).max(80),
  /** Optional lead (submission) id so the call is attributed to a specific lead. */
  submissionId: z.string().min(1).max(80).optional(),
});

export const leadNoteSchema = z.object({
  note: z.string().trim().min(1).max(1000),
});

export const leadFollowUpSchema = z.object({
  /** YYYY-MM-DD; empty string clears the follow-up. */
  date: z.string().max(20),
});

export const leadLogCallSchema = z.object({
  note: z.string().trim().max(500).optional(),
});

export const licenseApplicationSchema = z.object({
  name: z.string().min(2).max(120),
  phone: z.string().min(9).max(20),
  email: z.union([z.email(), z.literal("")]).optional(),
  nationalId: z.string().max(30).optional(),
  licenseType: z.enum(["learner", "provisional", "full", "renewal"]),
});

export const licenseStageSchema = z.object({
  id: z.string().min(1).max(80),
  stage: z.enum([
    "submitted",
    "documents_review",
    "uneb_registered",
    "theory_passed",
    "practical_scheduled",
    "practical_passed",
    "ura_submitted",
    "license_issued",
    "rejected",
  ]),
  notes: z.string().max(500).optional(),
});
