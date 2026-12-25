import type { CourseStep } from "@/lib/types";

export type DrivingPackage = {
  id: string;
  name: string;
  description: string;
  price: string;
  featured?: boolean;
  /** Expected learning path — the course's full sequence of lessons & milestones. */
  path: CourseStep[];
};

type StepInput = Omit<CourseStep, "id" | "order">;

function buildPath(id: string, steps: StepInput[]): CourseStep[] {
  return steps.map((s, i) => ({ ...s, id: `${id}-s${i + 1}`, order: i + 1 }));
}

function theory(title: string, description: string, durationMin = 60): StepInput {
  return { kind: "theory", title, description, durationMin };
}

function practical(title: string, durationMin = 60): StepInput {
  return { kind: "practical", title, durationMin };
}

function assessment(title: string, description: string, durationMin = 60): StepInput {
  return { kind: "assessment", title, description, durationMin };
}

function license(title: string, description: string): StepInput {
  return { kind: "license", title, description };
}

function practicalSeries(count: number): StepInput[] {
  return Array.from({ length: count }, (_, i) => practical(`Practical lesson ${i + 1}`));
}

export const drivingPackages: DrivingPackage[] = [
  {
    id: "starter",
    name: "Starter Package",
    description: "Theory + 8 practical lessons",
    price: "UGX 250K",
    path: buildPath("starter", [
      theory("Highway Code & road signs", "Traffic rules, signs and signals"),
      theory("Vehicle controls & safety", "Cockpit drill and pre-drive checks"),
      ...practicalSeries(8),
      assessment("Theory assessment", "Written theory test"),
      license("Learner permit application", "Guidance through the learner permit"),
    ]),
  },
  {
    id: "standard",
    name: "Standard Package ★",
    description: "Theory + 16 lessons + test prep",
    price: "UGX 420K",
    featured: true,
    path: buildPath("standard", [
      theory("Highway Code & road signs", "Traffic rules, signs and signals"),
      theory("Vehicle controls & safety", "Cockpit drill and pre-drive checks"),
      ...practicalSeries(16),
      assessment("Test preparation", "Mock practical test and briefing"),
      assessment("Practical test", "Official driving test booking"),
      license("Full licence application", "URA submission and licence issuance"),
    ]),
  },
  {
    id: "premium",
    name: "Premium Package",
    description: "All-inclusive + highway + night driving",
    price: "UGX 650K",
    path: buildPath("premium", [
      theory("Highway Code & road signs", "Traffic rules, signs and signals"),
      theory("Vehicle controls & safety", "Cockpit drill and pre-drive checks"),
      ...practicalSeries(16),
      practical("Highway driving", 90),
      practical("Night driving", 90),
      assessment("Advanced assessment", "Full assessment incl. highway & night"),
      license("Full licence application", "URA submission and licence issuance"),
    ]),
  },
  {
    id: "refresher",
    name: "Refresher Course",
    description: "4 practical sessions for licensed drivers",
    price: "UGX 180K",
    path: buildPath("refresher", [
      ...practicalSeries(4),
      assessment("Refresher assessment", "Confidence check and feedback"),
    ]),
  },
];

export function getCourseById(id: string): DrivingPackage | undefined {
  return drivingPackages.find((p) => p.id === id);
}

export function getCourseByName(name: string): DrivingPackage | undefined {
  return drivingPackages.find((p) => p.name === name);
}
