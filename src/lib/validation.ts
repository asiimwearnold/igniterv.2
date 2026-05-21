import { z } from "zod";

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
  ]),
  name: z.string().min(2).max(120),
  phone: z.string().min(9).max(20),
  email: z.union([z.email(), z.literal("")]).optional(),
  message: z.string().max(2000).optional(),
  metadata: z.record(z.string(), z.string()).optional(),
});

export const statusUpdateSchema = z.object({
  id: z.string().uuid(),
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
  role: z.enum(["admin", "sales_agent"]),
  phone: z.string().optional(),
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
});

export const licenseApplicationSchema = z.object({
  name: z.string().min(2).max(120),
  phone: z.string().min(9).max(20),
  email: z.union([z.email(), z.literal("")]).optional(),
  nationalId: z.string().max(30).optional(),
  licenseType: z.enum(["learner", "provisional", "full", "renewal"]),
});

export const licenseStageSchema = z.object({
  id: z.string().uuid(),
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
