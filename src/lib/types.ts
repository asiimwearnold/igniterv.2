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
  | "corporate_training";

export type UserRole =
  | "visitor"
  | "customer"
  | "student"
  | "sales_prospect"
  | "fleet_client"
  | "corporate";

export type SubmissionStatus = "new" | "contacted" | "qualified" | "closed";

export type AgentRole = "admin" | "sales_agent";

export type Agent = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: AgentRole;
  phone?: string;
  active: boolean;
  createdAt: string;
};

export type CarCategory = "suv" | "sedan" | "truck";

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
  featured?: boolean;
  available?: boolean;        // false = sold / reserved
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

export type Submission = {
  id: string;
  type: SubmissionType;
  role: UserRole;
  name: string;
  phone: string;
  email?: string;
  message?: string;
  metadata?: Record<string, string>;
  status: SubmissionStatus;
  assignedAgentId?: string;
  createdAt: string;
  source: "website" | "dashboard";
};

export type Store = {
  submissions: Submission[];
  licenseApplications: LicenseApplication[];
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
};

export const roleLabels: Record<UserRole, string> = {
  visitor: "Visitor",
  customer: "Customer",
  student: "Student",
  sales_prospect: "Sales Prospect",
  fleet_client: "Fleet Client",
  corporate: "Corporate",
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
  };
  return map[type];
}
