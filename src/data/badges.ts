/**
 * Student achievements: a declarative badge catalogue + the competitions a
 * student can join. Badges are DERIVED from enrollment progress (never stored),
 * so they can never drift from the learning path.
 */

export type BadgeTier = "bronze" | "silver" | "gold";

export type BadgeProgress = {
  pct: number;
  completed: number;
  total: number;
  courseCompleted: boolean;
  completedTheory: number;
  totalTheory: number;
  completedHandsOn: number; // practical + workshop
  totalHandsOn: number;
  completedAssessments: number;
  totalAssessments: number;
};

export type BadgeDef = {
  id: string;
  name: string;
  description: string;
  icon: string;
  tier: BadgeTier;
  rule: (p: BadgeProgress) => boolean;
};

export const BADGES: BadgeDef[] = [
  {
    id: "first-step",
    name: "First Step",
    description: "Complete your first step",
    icon: "🚀",
    tier: "bronze",
    rule: (p) => p.completed >= 1,
  },
  {
    id: "book-smart",
    name: "Book Smart",
    description: "Finish every theory step",
    icon: "📚",
    tier: "bronze",
    rule: (p) => p.totalTheory > 0 && p.completedTheory >= p.totalTheory,
  },
  {
    id: "halfway",
    name: "Halfway There",
    description: "Reach 50% of your course",
    icon: "🏁",
    tier: "silver",
    rule: (p) => p.pct >= 50,
  },
  {
    id: "hands-on",
    name: "Hands-On",
    description: "Finish every practical / workshop step",
    icon: "🔧",
    tier: "silver",
    rule: (p) => p.totalHandsOn > 0 && p.completedHandsOn >= p.totalHandsOn,
  },
  {
    id: "assessed",
    name: "Assessed",
    description: "Pass every assessment",
    icon: "📝",
    tier: "silver",
    rule: (p) => p.totalAssessments > 0 && p.completedAssessments >= p.totalAssessments,
  },
  {
    id: "graduate",
    name: "Graduate",
    description: "Complete the whole course",
    icon: "🎓",
    tier: "gold",
    rule: (p) => p.courseCompleted,
  },
];

export type CompetitionDef = {
  id: string;
  title: string;
  description: string;
  metric: "steps_completed";
  prize: string;
  endsAt: string; // ISO
};

export const COMPETITIONS: CompetitionDef[] = [
  {
    id: "monthly-learner",
    title: "Monthly Top Learner",
    description: "Complete the most steps this month to top the leaderboard.",
    metric: "steps_completed",
    prize: "UGX 50,000 fuel voucher",
    endsAt: "2027-01-31T23:59:59Z",
  },
  {
    id: "graduate-sprint",
    title: "Graduate Sprint",
    description: "Finish your course to claim a free refresher.",
    metric: "steps_completed",
    prize: "Free refresher course",
    endsAt: "2027-03-31T23:59:59Z",
  },
];

export type CompetitionEntry = {
  id: string;
  competitionId: string;
  customerId?: string;
  name: string;
  phone: string;
  joinedAt: string;
};
