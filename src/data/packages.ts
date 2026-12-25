import type { CourseStep } from "@/lib/types";

export type CourseTrack = "driving" | "mechanics" | "custom_build";

export const TRACK_LABELS: Record<CourseTrack, string> = {
  driving: "Driving",
  mechanics: "Mechanics",
  custom_build: "Custom builds",
};

/** A school course — one track's full learning path. */
export type Course = {
  id: string;
  name: string;
  description: string;
  price: string;
  track: CourseTrack;
  featured?: boolean;
  /** Expected learning path — the course's full sequence of lessons & milestones. */
  path: CourseStep[];
};

/** @deprecated use `Course` (kept so existing imports keep compiling). */
export type DrivingPackage = Course;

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

function certificate(title: string, description: string): StepInput {
  return { kind: "certificate", title, description };
}

function workshop(title: string, description: string, durationMin = 120): StepInput {
  return { kind: "workshop", title, description, durationMin };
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
    track: "driving",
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
    track: "driving",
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
    track: "driving",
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
    track: "driving",
    path: buildPath("refresher", [
      ...practicalSeries(4),
      assessment("Refresher assessment", "Confidence check and feedback"),
    ]),
  },
];

export const mechanicsPackages: Course[] = [
  {
    id: "mechanics-essentials",
    name: "Mechanics Essentials",
    description: "Diagnostics, servicing & repairs",
    price: "UGX 800K",
    track: "mechanics",
    featured: true,
    path: buildPath("mechanics-essentials", [
      theory("Engine & vehicle systems", "How engines, transmission and brakes work"),
      theory("Tools & workshop safety", "Handling lifts, tools and safety gear"),
      theory("Electrical & battery basics", "Wiring, fuses, charging and starting"),
      workshop("Engine service & oil change", "Full service procedure on a live vehicle"),
      workshop("Brakes & suspension", "Inspect, replace and set up brakes and suspension"),
      workshop("On-board diagnostics", "Read and clear fault codes with a scan tool"),
      assessment("Practical assessment", "Diagnose and repair a set fault under supervision"),
      certificate("Certificate of Completion", "Ignite RV workshop certificate"),
    ]),
  },
];

export const customBuildPackages: Course[] = [
  {
    id: "custom-fabrication",
    name: "Custom Builds & Fabrication",
    description: "Design, weld & build custom vehicles",
    price: "UGX 1.2M",
    track: "custom_build",
    path: buildPath("custom-fabrication", [
      theory("Design & materials", "Frames, panels, and choosing the right steel"),
      theory("Welding & fabrication basics", "MIG, arc and safe workshop practice"),
      workshop("Frame & chassis work", "Measure, cut and weld a chassis section"),
      workshop("Custom body & paint", "Shape panels and finish a body panel"),
      workshop("Engine swaps & tuning", "Remove, fit and tune an engine"),
      assessment("Build showcase", "Present and assess your build"),
      certificate("Build certificate", "Ignite RV custom-build certificate"),
    ]),
  },
];

export const allCourses: Course[] = [
  ...drivingPackages,
  ...mechanicsPackages,
  ...customBuildPackages,
];

export function getCourseById(id: string): Course | undefined {
  return allCourses.find((p) => p.id === id);
}

export function getCourseByName(name: string): Course | undefined {
  return allCourses.find((p) => p.name === name);
}

export function courseTrack(courseId: string): CourseTrack | undefined {
  return allCourses.find((p) => p.id === courseId)?.track;
}
