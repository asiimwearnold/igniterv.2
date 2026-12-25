import { readJson, updateJson } from "./json-db";
import { getCourseById } from "@/data/packages";
import { belongsToCustomer } from "./customer-link";
import type {
  Customer,
  Enrollment,
  EnrollmentStatus,
  EnrollmentStep,
  EnrollmentStepStatus,
} from "./types";

const FILE = "enrollments.json";
type EnrollmentsFile = { enrollments: Enrollment[] };
const empty = (): EnrollmentsFile => ({ enrollments: [] });

export async function getEnrollments(): Promise<Enrollment[]> {
  const data = await readJson(FILE, empty);
  return [...(data.enrollments ?? [])].sort((a, b) =>
    a.updatedAt < b.updatedAt ? 1 : -1,
  );
}

export async function getEnrollmentById(id: string): Promise<Enrollment | null> {
  const data = await readJson(FILE, empty);
  return data.enrollments.find((e) => e.id === id) ?? null;
}

export async function getEnrollmentsByCustomer(
  customer: Pick<Customer, "id" | "email" | "phone">,
): Promise<Enrollment[]> {
  const data = await readJson(FILE, empty);
  return data.enrollments.filter((e) => belongsToCustomer(customer, e));
}

/** Create an enrollment with the full expected learning path (all steps pending). */
export async function createEnrollment(input: {
  customerId?: string;
  name: string;
  phone: string;
  email?: string;
  courseId: string;
}): Promise<Enrollment | null> {
  const course = getCourseById(input.courseId);
  if (!course) return null;
  const now = new Date().toISOString();
  const enrollment: Enrollment = {
    id: crypto.randomUUID(),
    customerId: input.customerId,
    name: input.name.trim(),
    phone: input.phone.trim(),
    email: input.email,
    courseId: course.id,
    courseName: course.name,
    status: "active",
    steps: course.path.map<EnrollmentStep>((s) => ({
      stepId: s.id,
      status: "not_started",
    })),
    startedAt: now,
    updatedAt: now,
  };
  await updateJson(FILE, empty, (data) => ({
    enrollments: [...(data.enrollments ?? []), enrollment],
  }));
  return enrollment;
}

/** Advance a single step (theory self-serve, practical/assessment staff sign-off). */
export async function updateEnrollmentStep(
  id: string,
  stepId: string,
  status: EnrollmentStepStatus,
  signOffBy?: string,
  score?: number,
): Promise<Enrollment | null> {
  let updated: Enrollment | null = null;
  await updateJson(FILE, empty, (data) => {
    const enrollments = data.enrollments ?? [];
    const idx = enrollments.findIndex((e) => e.id === id);
    if (idx === -1) return data;
    const e = enrollments[idx];
    const steps = e.steps.map((s) => {
      if (s.stepId !== stepId) return s;
      if (status === "completed") {
        return {
          ...s,
          status,
          completedAt: new Date().toISOString(),
          signedOffBy: signOffBy ?? s.signedOffBy,
          score: score ?? s.score,
        };
      }
      if (status === "not_started") {
        // Undo: clear any completion evidence so the step reads as untouched.
        return { ...s, status, completedAt: undefined, signedOffBy: undefined, score: undefined };
      }
      return { ...s, status };
    });
    const allDone = steps.length > 0 && steps.every((s) => s.status === "completed");
    updated = {
      ...e,
      steps,
      status: allDone ? "completed" : "active",
      updatedAt: new Date().toISOString(),
    };
    const next = [...enrollments];
    next[idx] = updated;
    return { enrollments: next };
  });
  return updated;
}

export async function setEnrollmentStatus(
  id: string,
  status: EnrollmentStatus,
): Promise<Enrollment | null> {
  let updated: Enrollment | null = null;
  await updateJson(FILE, empty, (data) => {
    const enrollments = data.enrollments ?? [];
    const idx = enrollments.findIndex((e) => e.id === id);
    if (idx === -1) return data;
    updated = { ...enrollments[idx], status, updatedAt: new Date().toISOString() };
    const next = [...enrollments];
    next[idx] = updated;
    return { enrollments: next };
  });
  return updated;
}