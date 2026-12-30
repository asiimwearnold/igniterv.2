export type SubmissionType =
  | "lead"
  | "enrollment"
  | "car_inquiry"
  | "test_drive"
  | "financing"
  | "trade_in"
  | "fleet"
  | "insurance"
  | "license_help"
  | "corporate_training"
  | "rental_booking"
  | "sell_item"
  | "equipment_inquiry"
  | "mechanic_booking"
  | "host_application"
  | "provider_application"
  | "order";

export type UserRole =
  | "visitor"
  | "customer"
  | "student"
  | "sales_prospect"
  | "fleet_client"
  | "corporate"
  | "partner";

export type SubmissionStatus = "new" | "contacted" | "qualified" | "closed";

export type AgentRole = "admin" | "sales_agent" | "ops_agent";

export type Agent = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: AgentRole;
  phone?: string;
  /** Gauge theme slug picked on the workload band knob. */
  theme?: string;
  active: boolean;
  createdAt: string;
};

export type CarCategory = "suv" | "sedan" | "truck" | "bike";

/** Marketplace modes for a listing. Omitting the field on legacy records means "sale". */
export type ListingMode = "sale" | "rent" | "sale_and_rent";

export type InspectionItem = {
  label: string;
  passed: boolean;
};

export type InspectionReport = {
  score: number;          // 0–100
  inspectedBy: string;
  inspectedAt: string;    // YYYY-MM-DD
  items: InspectionItem[];
  notes?: string;
};

export const INSPECTION_CHECKLIST = [
  "Engine & oil",
  "Transmission",
  "Brakes & suspension",
  "Tyres & alignment",
  "Electrical & battery",
  "Body & paint",
  "Interior & AC",
  "Documents & history",
] as const;

export type CarRecord = {
  id: string;
  name: string;
  subtitle: string;
  price: string;
  priceValue: number;
  specs: string[];
  condition: "new" | "used";
  category: CarCategory;
  imageUrl: string;
  images?: string[];          // additional gallery images
  videoUrl?: string;          // YouTube embed URL or direct video
  description?: string;       // full marketing description
  highlights?: string[];      // bullet-point selling points
  mileage?: string;           // e.g. "45,000 km"
  year?: number;
  color?: string;
  /** Make for the brand rail and the marketplace make filter. Omitted = first word of `name`. */
  brand?: string;
  featured?: boolean;
  available?: boolean;        // false = sold / reserved
  listingMode?: ListingMode;  // sale, rent, or both (defaults to sale)
  dailyRate?: number;         // UGX per rental day
  weeklyRate?: number;        // UGX per 7-day rental
  rentalDeposit?: number;     // refundable security deposit
  /** Trip-cost fields: included distance per rental day, and per-unit charges. */
  includedKmPerDay?: number;  // km/day included in the base rate (default 100)
  excessKmRate?: number;      // UGX per extra km beyond the allowance
  lateHourRate?: number;      // UGX per hour returned after the scheduled end
  inspection?: InspectionReport;
  createdAt: string;
  updatedAt: string;
};

export type EquipmentCategory =
  | "exterior"
  | "lighting"
  | "bumpers"
  | "tyres"
  | "wheel-caps"
  | "engine-parts"
  | "interior"
  | "electronics"
  | "tools"
  | "car-care";

/**
 * A car part or accessory sold from the equipment store (sale only: parts are
 * not rented). Fitment fields describe which vehicle the item fits; import
 * fields describe the stock batch.
 */
export type EquipmentRecord = {
  id: string;
  name: string;
  subtitle: string;
  category: EquipmentCategory;
  condition: "new" | "used";
  /** Part manufacturer, e.g. Denso, Valeo, Bridgestone. */
  brand?: string;
  /** Manufacturer part / reference number. */
  partNumber?: string;
  /** Vehicle body type: SUV, Sedan, Pickup, Universal. */
  vehicleType?: string;
  /** Car make the part fits, e.g. Toyota. */
  vehicleMake?: string;
  /** Car model the part fits, e.g. RAV4. */
  vehicleModel?: string;
  /** First model year the part fits (inclusive). */
  yearFrom?: number;
  /** Last model year the part fits (inclusive). */
  yearTo?: number;
  /** Date the stock batch was imported (YYYY-MM-DD). */
  importDate?: string;
  /** Country the part was sourced from. */
  countryOfOrigin?: string;
  /** Warranty offered on the part, e.g. "6 months". */
  warranty?: string;
  /** Extra fitment notes (trims, engines, variations). */
  fitmentNotes?: string;
  price: string;
  priceValue: number;
  specs: string[];
  imageUrl: string;
  images?: string[];
  description?: string;
  highlights?: string[];
  stock?: number;
  featured?: boolean;
  available?: boolean;
  /** Reseller partner that owns this listing (set when published from their request). */
  providerId?: string;
  createdAt: string;
  updatedAt: string;
};

export type BookingKind = "car_rental" | "bike_rental" | "equipment_rental";
export type BookingStatus =
  | "pending"
  | "confirmed"
  | "active"
  | "completed"
  | "cancelled";

export type Booking = {
  id: string;
  kind: BookingKind;
  itemId: string;
  itemName: string;
  customerId?: string;
  customerName: string;
  phone: string;
  email?: string;
  startDate: string;     // YYYY-MM-DD
  endDate: string;       // YYYY-MM-DD
  days: number;
  dailyRate: number;
  total: number;         // computed server-side
  deposit: number;
  pickupLocation?: string;
  notes?: string;
  status: BookingStatus;
  /** Mirrors the linked payment's status (set when a payment record exists). */
  paymentStatus?: PaymentStatus;
  createdAt: string;
  updatedAt: string;
};

// ── Trip telemetry (rental GPS) ──────────────────────────────────────────

export type TelemetryProviderName = "none" | "mock" | "traccar";

/** One position/velocity fix. Field names mirror Traccar/NMEA; units are km/h and km. */
export type TripSample = {
  at: string;          // ISO timestamp
  lat: number;
  lng: number;
  speedKph?: number;   // normalised from knots (× 1.852) by the adapter
  courseDeg?: number;  // 0–360
  altitudeM?: number;
  accuracyM?: number;
  valid: boolean;
  odometerKm?: number;
};

export type TripSummary = {
  distanceKm: number;
  maxSpeedKph: number;
  avgSpeedKph: number;
  durationS: number;
};

/** Persisted trip record (meta only: samples/summary are resolved on read). */
export type TripTelemetry = {
  provider: TelemetryProviderName;
  deviceId?: string;   // provider-side id; never exposed to the browser
  startedAt?: string;
  endedAt?: string;
  startOdometerKm?: number;
  endOdometerKm?: number;
  summary?: TripSummary; // frozen when the trip ends
};

export const mechanicServiceTypes = [
  "Full service & oil change",
  "Diagnostics & inspection",
  "Brakes & suspension",
  "Tyres & wheel alignment",
  "Electrical & battery",
  "Bodywork & paint",
  "AC & cooling",
  "Car wash & detailing",
] as const;

export type MechanicServiceType = (typeof mechanicServiceTypes)[number];

export type Mechanic = {
  id: string;
  name: string;
  garage: string;
  specialty: string;
  /** Short "About" copy shown on the public mechanic profile. */
  bio?: string;
  services: string[];
  location: string;
  rating: number;        // out of 5
  reviews: number;
  jobsDone: number;
  priceFrom: number;     // UGX from-price for a standard service
  phone?: string;
  available: boolean;
  featured?: boolean;
  /** True when the linked partner holds an active "Direct" subscription. */
  directContact?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type MechanicBookingStatus =
  | "pending"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled";

export type MechanicBooking = {
  id: string;
  mechanicId?: string;
  mechanicName?: string;
  customerId?: string;
  customerName: string;
  phone: string;
  email?: string;
  vehicle: string;       // e.g. "Toyota RAV4 · UBA 123A"
  serviceType: string;
  preferredDate: string; // YYYY-MM-DD
  preferredTime: string; // e.g. "8am-10am"
  serviceLocation: "drop_off" | "pickup";
  notes?: string;
  /** Partner-set quote (UGX) when the mechanic confirms a request. */
  quotedPrice?: number;
  /** Partner's note to the customer (e.g. alternate slot / what to bring). */
  partnerNote?: string;
  status: MechanicBookingStatus;
  repairReport?: RepairReport;
  createdAt: string;
  updatedAt: string;
};

/** Work done by a mechanic after a booking: must include a post-repair inspection to complete a job. */
export type RepairReport = {
  summary: string;          // work carried out
  parts?: string;           // parts replaced
  cost?: number;            // UGX labour + parts
  completedAt: string;      // ISO timestamp of report
  inspection?: InspectionReport;
};

/** What a customer uses Ignite RV for: drives which account sections they see. */
export const PURPOSES = [
  "buy_parts",
  "buy_car",
  "rent",
  "sell",
  "host",
  "driving_school",
  "license",
  "mechanic_service",
] as const;

export type Purpose = (typeof PURPOSES)[number];

export const purposeLabels: Record<Purpose, string> = {
  buy_parts: "Buy parts & accessories",
  buy_car: "Buy a car",
  rent: "Rent a car",
  sell: "Sell my car or parts",
  host: "Rent out my car",
  driving_school: "Driving school",
  license: "Driving licence",
  mechanic_service: "Mechanic service",
};

export type Customer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  /** Optional for legacy accounts; inferred from records when absent. */
  purposes?: Purpose[];
  createdAt: string;
  updatedAt: string;
};

export type SavedListing = {
  id: string;
  customerId: string;
  listingId: string;
  kind: "car" | "equipment";
  createdAt: string;
};

export type SavedSearch = {
  id: string;
  customerId: string;
  label: string;
  query: string;
  filters: Record<string, string>;
  href: string;
  createdAt: string;
};

export type ReviewTargetType = "listing" | "mechanic";

export type Review = {
  id: string;
  targetType: ReviewTargetType;
  targetId: string;
  customerId: string;
  customerName: string;
  rating: number;   // 1–5
  title?: string;
  body: string;
  createdAt: string;
  updatedAt: string;
};

export type OrderItem = {
  listingId: string;
  kind: "car" | "equipment";
  name: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  /** Reseller partner owning the listing: drives the vendor payout ledger. */
  providerId?: string;
};

export type OrderStatus =
  | "requested"
  | "confirmed"
  | "ready"
  | "completed"
  | "cancelled";

export type OrderFulfilment = "pickup" | "delivery";

export type Order = {
  id: string;
  customerId: string;
  customerName: string;
  phone: string;
  items: OrderItem[];
  total: number;
  fulfilment: OrderFulfilment;
  deliveryAddress?: string;
  notes?: string;
  status: OrderStatus;
  /** Mirrors the linked payment's status (set when a payment record exists). */
  paymentStatus?: PaymentStatus;
  createdAt: string;
  updatedAt: string;
};

// ── Payments (provider-agnostic: manual by default, Stripe when keys are set) ──

export type PaymentStatus =
  | "pending"
  | "paid"
  | "failed"
  | "expired"
  | "refunded";

export type PaymentMethod =
  | "manual"
  | "stripe"
  | "mtn_momo"
  | "airtel_money";

export type PaymentEntityType = "order" | "booking" | "car_reservation";

export type Payment = {
  id: string;
  /** Human reference shown to the customer, e.g. "PAY-8F3K2A". */
  ref: string;
  entityType: PaymentEntityType;
  entityId: string;
  customerId: string;
  customerName: string;
  /** Whole shillings: UGX has no minor unit. */
  amount: number;
  currency: "UGX";
  method: PaymentMethod;
  status: PaymentStatus;
  description?: string;
  /** Id from the payment provider (Stripe Checkout Session id, MoMo txn id). */
  providerRef?: string;
  /** Hosted checkout URL for redirect providers (Stripe). Never for manual. */
  checkoutUrl?: string;
  /** What the customer should do next in manual mode. */
  instructions?: string;
  paidAt?: string;
  refundedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export const paymentStatusLabels: Record<PaymentStatus, string> = {
  pending: "Awaiting payment",
  paid: "Paid",
  failed: "Failed",
  expired: "Expired",
  refunded: "Refunded",
};

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  manual: "Pay on collection",
  stripe: "Card / online (Stripe)",
  mtn_momo: "MTN Mobile Money",
  airtel_money: "Airtel Money",
};

// ── Vendor payouts (reseller earnings ledger; rates await §4.6 sign-off) ──

export type PayoutStatus = "pending" | "approved" | "paid";

export type Payout = {
  id: string;
  /** Human reference, e.g. "PO-8F3K2A". */
  ref: string;
  providerId: string;
  providerName: string;
  orderId: string;
  /** Order id prefix shown in both portals. */
  orderRef: string;
  description: string;
  gross: number;
  commissionPct: number;
  commission: number;
  net: number;
  /** Payout due date (YYYY-MM-DD): T+2 business days after completion. */
  dueDate: string;
  /** When the due-date sweep told ops this payout is due (set once). */
  dueNotifiedAt?: string;
  status: PayoutStatus;
  approvedAt?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
};

export const payoutStatusLabels: Record<PayoutStatus, string> = {
  pending: "Scheduled",
  approved: "Approved",
  paid: "Paid",
};

export type HostApplicationStatus = "pending" | "approved" | "rejected";

export type HostApplication = {
  id: string;
  customerId?: string;
  ownerName: string;
  phone: string;
  email?: string;
  planId: string;
  carName: string;
  carYear?: number;
  carCategory: CarCategory;
  carCondition: "new" | "used";
  expectedDailyRate: number;
  hasInsurance?: boolean;
  notes?: string;
  status: HostApplicationStatus;
  publishedListingId?: string;
  /** Reason recorded when staff reject the application. */
  reviewNote?: string;
  /** Inspection recorded at approval: required before a host car can go live. */
  inspection?: InspectionReport;
  createdAt: string;
  updatedAt: string;
};

export type SellRequestKind = "car" | "equipment" | "swap";

export type SellPaymentOption = "cash" | "hire_purchase" | "card";

export const sellPaymentOptionLabels: Record<SellPaymentOption, string> = {
  cash: "Cash",
  hire_purchase: "Hire purchase",
  card: "Card",
};
export type SellRequestStatus =
  | "pending"
  | "published"
  | "unpublished"
  | "rejected"
  | "closed";

export type SellRequest = {
  id: string;
  kind: SellRequestKind;
  name: string;
  category: string;      // car category or equipment category
  condition: "new" | "used";
  year?: number;
  priceValue: number;
  price: string;         // formatted UGX
  openToRent?: boolean;
  dailyRate?: number;
  // Equipment fitment & import details (equipment listings only).
  brand?: string;
  partNumber?: string;
  vehicleType?: string;
  vehicleMake?: string;
  vehicleModel?: string;
  yearFrom?: number;
  yearTo?: number;
  importDate?: string;
  countryOfOrigin?: string;
  warranty?: string;
  description?: string;
  imageUrl?: string;
  /** Photos uploaded with the request (phone sell flow, up to 6). */
  imageUrls?: string[];
  sellerName: string;
  phone: string;
  email?: string;
  customerId?: string;
  /** Reseller partner that submitted this item (lists it in their portal). */
  providerId?: string;
  /** Units available when published (equipment only; defaults to 1). */
  stock?: number;
  /** Swap deals: what the owner wants in exchange, and the cash they can add. */
  swapFor?: string;
  swapBudget?: number;
  /** How the owner wants the deal settled (cash, hire purchase, card). */
  paymentOptions?: SellPaymentOption[];
  status: SellRequestStatus;
  publishedId?: string;
  /** Reason recorded when staff reject the request. */
  reviewNote?: string;
  /** Inspection recorded at approval: required before a car can be published. */
  inspection?: InspectionReport;
  createdAt: string;
  updatedAt: string;
};

export type LicenseStage =
  | "submitted"
  | "documents_review"
  | "uneb_registered"
  | "theory_passed"
  | "practical_scheduled"
  | "practical_passed"
  | "ura_submitted"
  | "license_issued"
  | "rejected";

export type LicenseApplication = {
  id: string;
  customerId?: string;
  name: string;
  phone: string;
  email?: string;
  nationalId?: string;
  licenseType: "learner" | "provisional" | "full" | "renewal";
  stage: LicenseStage;
  documents: {
    nationalId: boolean;
    passportPhotos: boolean;
    medicalCertificate: boolean;
    learnerPermit: boolean;
  };
  notes?: string;
  assignedAgentId?: string;
  createdAt: string;
  updatedAt: string;
};

export type LeadActivityKind =
  | "assigned"
  | "unassigned"
  | "status"
  | "note"
  | "follow_up"
  | "call"; // "call" is used only for externally logged (out-of-app) contacts

/** A single event in a lead's progress timeline. In-app calls are read from the
 *  call log via `submissionId` instead of being duplicated here. */
export type LeadActivity = {
  id: string;
  at: string;              // ISO timestamp
  kind: LeadActivityKind;
  /** Staff account that performed the action (absent for system events). */
  byAgentId?: string;
  byAgentName?: string;
  /** For "status": the previous pipeline status. */
  from?: string;
  /** For "status"/"assigned"/"follow_up": the new status / assignee id / date. */
  to?: string;
  /** For "call": outcome label (e.g. "external"). */
  callStatus?: string;
  /** For "note"/"call": free-text. */
  note?: string;
  /** For "follow_up": when to follow up (YYYY-MM-DD). */
  followUpAt?: string;
};

export type Submission = {
  id: string;
  type: SubmissionType;
  role: UserRole;
  /** Customer account that submitted this (stamped when signed in / claimed). */
  customerId?: string;
  name: string;
  phone: string;
  email?: string;
  message?: string;
  metadata?: Record<string, string>;
  status: SubmissionStatus;
  assignedAgentId?: string;
  createdAt: string;
  source: "website" | "dashboard";
  /** When the lead was last (re)assigned; set by assignSubmission. */
  assignedAt?: string;
  /** Last in-app or logged contact: drives the "called" indicator. */
  lastContactedAt?: string;
  /** Agent account id that made the last contact. */
  lastContactedBy?: string;
  /** Total recorded contacts (in-app + logged). */
  callCount?: number;
  /** Next follow-up date (YYYY-MM-DD). */
  followUpAt?: string;
  /** When the SLA sweep escalated this ticket to admin (set once, never repeated). */
  slaEscalatedAt?: string;
  /** Progress timeline (assignments, status changes, notes, follow-ups, logged calls). */
  activities?: LeadActivity[];
};

export type Store = {
  submissions: Submission[];
  licenseApplications: LicenseApplication[];
};

// ── Driving school: courses, learning path & progress ──

export type CourseStepKind =
  | "theory"
  | "practical"
  | "assessment"
  | "license"
  | "workshop"
  | "certificate";

export type CourseStep = {
  id: string;
  kind: CourseStepKind;
  title: string;
  description?: string;
  durationMin?: number;
  order: number;
};

export type EnrollmentStatus = "active" | "paused" | "completed" | "cancelled";
export type EnrollmentStepStatus = "not_started" | "in_progress" | "completed";

export type EnrollmentStep = {
  stepId: string;
  status: EnrollmentStepStatus;
  completedAt?: string;
  /** Staff / instructor who signed this step off. */
  signedOffBy?: string;
  score?: number;
};

export type Enrollment = {
  id: string;
  customerId?: string;
  name: string;
  phone: string;
  email?: string;
  courseId: string;
  courseName: string;
  status: EnrollmentStatus;
  /** One entry per catalogue step, initialized to `not_started`. */
  steps: EnrollmentStep[];
  licenseApplicationId?: string;
  startedAt: string;
  updatedAt: string;
};

export const enrollmentStatusLabels: Record<EnrollmentStatus, string> = {
  active: "In progress",
  paused: "Paused",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const submissionTypeLabels: Record<SubmissionType, string> = {
  lead: "General Lead",
  enrollment: "Driving School",
  car_inquiry: "Car Inquiry",
  test_drive: "Test Drive",
  financing: "Financing",
  trade_in: "Trade-In",
  fleet: "Fleet Sales",
  insurance: "Insurance",
  license_help: "License Processing",
  corporate_training: "Corporate Training",
  rental_booking: "Rental Booking",
  sell_item: "Sell Listing",
  equipment_inquiry: "Equipment Inquiry",
  mechanic_booking: "Mechanic Booking",
  host_application: "Host Application",
  provider_application: "Partner Application",
  order: "Order Request",
};

export const listingModeLabels: Record<ListingMode, string> = {
  sale: "For Sale",
  rent: "For Rent",
  sale_and_rent: "Sale & Rent",
};

export const equipmentCategoryLabels: Record<EquipmentCategory, string> = {
  exterior: "Exterior & Trim",
  lighting: "Car Lights",
  bumpers: "Bumpers & Grilles",
  tyres: "Tyres",
  "wheel-caps": "Wheel Caps & Rims",
  "engine-parts": "Engine Parts",
  interior: "Interior & Comfort",
  electronics: "Electronics & Audio",
  tools: "Tools & Recovery",
  "car-care": "Car Care",
};

export const bookingStatusLabels: Record<BookingStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  active: "Active",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const sellRequestStatusLabels: Record<SellRequestStatus, string> = {
  pending: "Pending review",
  published: "Published",
  unpublished: "Unpublished",
  rejected: "Rejected",
  closed: "Handled",
};

export const hostApplicationStatusLabels: Record<HostApplicationStatus, string> = {
  pending: "Pending review",
  approved: "Approved",
  rejected: "Rejected",
};

export const mechanicBookingStatusLabels: Record<MechanicBookingStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const serviceLocationLabels: Record<"drop_off" | "pickup", string> = {
  drop_off: "Drop off at garage",
  pickup: "Pick up from my location",
};

export const orderStatusLabels: Record<OrderStatus, string> = {
  requested: "Requested",
  confirmed: "Confirmed",
  ready: "Ready",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const orderFulfilmentLabels: Record<OrderFulfilment, string> = {
  pickup: "Pick up at Nakawa",
  delivery: "Delivery",
};

export const roleLabels: Record<UserRole, string> = {
  visitor: "Visitor",
  customer: "Customer",
  student: "Student",
  sales_prospect: "Sales Prospect",
  fleet_client: "Fleet Client",
  corporate: "Corporate",
  partner: "Partner",
};

export const licenseStageLabels: Record<LicenseStage, string> = {
  submitted: "Submitted",
  documents_review: "Documents Review",
  uneb_registered: "UNEB Registered",
  theory_passed: "Theory Passed",
  practical_scheduled: "Practical Scheduled",
  practical_passed: "Practical Passed",
  ura_submitted: "URA Submitted",
  license_issued: "License Issued",
  rejected: "Rejected",
};

export function roleFromType(type: SubmissionType): UserRole {
  const map: Record<SubmissionType, UserRole> = {
    lead: "visitor",
    enrollment: "student",
    car_inquiry: "sales_prospect",
    test_drive: "customer",
    financing: "customer",
    trade_in: "customer",
    fleet: "fleet_client",
    insurance: "customer",
    license_help: "student",
    corporate_training: "corporate",
    rental_booking: "customer",
    sell_item: "customer",
    equipment_inquiry: "customer",
    mechanic_booking: "customer",
    host_application: "fleet_client",
    provider_application: "partner",
    order: "customer",
  };
  return map[type];
}

// ── Platform partners (mechanics, equipment resellers, instructors) ──

export type ProviderKind =
  | "mechanic"
  | "equipment_reseller"
  | "driving_instructor";

export type ProviderStatus = "pending" | "approved" | "rejected";

/** Mechanic "Direct" plan: paid monthly, unlocks direct customer contact. */
export type ProviderSubscriptionStatus = "active" | "inactive" | "past_due";

export type ProviderSubscription = {
  plan: "direct";
  status: ProviderSubscriptionStatus;
  /** ISO date the paid period runs through (exclusive). */
  currentPeriodEnd?: string;
  startedAt?: string;
};

export const providerKinds: ProviderKind[] = [
  "mechanic",
  "equipment_reseller",
  "driving_instructor",
];

export const providerKindLabels: Record<ProviderKind, string> = {
  mechanic: "Mechanic / Garage",
  equipment_reseller: "Equipment Reseller",
  driving_instructor: "Driving Instructor",
};

export const providerStatusLabels: Record<ProviderStatus, string> = {
  pending: "Pending review",
  approved: "Approved",
  rejected: "Rejected",
};

/** Selectable service / speciality tags per partner kind. */
export const providerServiceOptions: Record<ProviderKind, string[]> = {
  mechanic: [...mechanicServiceTypes],
  equipment_reseller: [
    "Exterior & Trim",
    "Car Lights",
    "Bumpers & Grilles",
    "Tyres",
    "Wheel Caps & Rims",
    "Engine Parts",
    "Interior & Comfort",
    "Electronics & Audio",
    "Tools & Recovery",
    "Car Care",
  ],
  driving_instructor: [
    "Learner lessons",
    "Refresher lessons",
    "Defensive driving",
    "Test preparation",
    "Corporate fleets",
  ],
};

export type ProviderAccount = {
  id: string;
  kind: ProviderKind;
  businessName: string;
  contactName: string;
  email: string;
  phone: string;
  location: string;
  description?: string;
  services: string[];
  priceFrom?: number;
  passwordHash: string;
  status: ProviderStatus;
  reviewNote?: string;
  /** Linked directory record (mechanics.json) once an approved mechanic goes live. */
  publishedId?: string;
  /** Customer account linked to this partner (created while signed in as a customer). */
  customerId?: string;
  /** Active "Direct" subscription for mechanics (unlocks direct contact). */
  subscription?: ProviderSubscription;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
};

// ── Staff notifications & audit trail (v1.0 Phase 0) ──

export type NotificationAudience = "admin" | "sales" | "ops";

export type StaffNotification = {
  id: string;
  audience: NotificationAudience;
  title: string;
  body: string;
  href?: string;
  entityType?: string;
  entityId?: string;
  readAt?: string;
  createdAt: string;
};

export type AuditEntry = {
  id: string;
  at: string;
  agentId: string;
  agentName: string;
  action: string;
  entity: string;
  entityId: string;
  meta?: Record<string, string>;
};

// ── Customer notifications (events → the account "Updates" tab) ──

/**
 * One row in a customer's notification list. Written by the comms subscriber
 * when a domain event fires (`src/lib/comms`), never by a route directly, so a
 * new flow gets notifications by emitting its event.
 */
export type CustomerNotification = {
  id: string;
  customerId: string;
  /** Event type that produced it, e.g. "order.confirmed". */
  kind: string;
  title: string;
  body: string;
  /** Deep link inside the account, e.g. "/account?tab=orders". */
  href?: string;
  readAt?: string;
  createdAt: string;
};
