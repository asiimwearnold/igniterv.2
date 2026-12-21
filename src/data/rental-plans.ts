export type RentalPlanId = "kickoff" | "steady" | "fleet" | "managed";

export type RentalPlan = {
  id: RentalPlanId;
  name: string;
  tagline: string;
  monthlyFee: number;      // UGX per month
  commissionPct: number;   // % Ignite keeps from each booking
  bestFor: string;
  featured?: boolean;
  badge?: string;
  perks: string[];
};

export const rentalPlans: RentalPlan[] = [
  {
    id: "kickoff",
    name: "Kickoff",
    tagline: "Start free — pay only when you earn",
    monthlyFee: 0,
    commissionPct: 25,
    bestFor: "First-time hosts testing the waters",
    badge: "Free to join",
    perks: [
      "Free listing on the Ignite RV marketplace",
      "Ignite handles inquiries, bookings and reminders",
      "You set daily/weekly rates and blackout dates",
      "Payout by Mobile Money within 48h of trip end",
      "No monthly fee — we earn only when you earn",
    ],
  },
  {
    id: "steady",
    name: "Steady",
    tagline: "For cars that rent every week",
    monthlyFee: 60_000,
    commissionPct: 15,
    bestFor: "Owners of 1–2 cars with regular bookings",
    featured: true,
    badge: "Most popular",
    perks: [
      "Everything in Kickoff",
      "Priority placement + “Verified host” badge",
      "Free professional photos and inspection",
      "Lower 15% platform fee — you keep 85%",
      "Founding Host offer: first 50 owners get 2 months free",
    ],
  },
  {
    id: "fleet",
    name: "Fleet Pro",
    tagline: "Built for small fleets and dealers",
    monthlyFee: 150_000,
    commissionPct: 8,
    bestFor: "Owners with 3–10 cars",
    badge: "Up to 10 cars",
    perks: [
      "Everything in Steady",
      "Put up to 10 vehicles on one account",
      "Featured placement across the rent page",
      "Dedicated account manager + monthly earnings report",
      "Free annual inspection for each car",
      "Lowest platform fee — you keep 92%",
    ],
  },
  {
    id: "managed",
    name: "Hands-off",
    tagline: "You own it, we run it",
    monthlyFee: 0,
    commissionPct: 35,
    bestFor: "Diaspora and busy owners who want zero effort",
    badge: "Zero monthly fee",
    perks: [
      "Ignite delivers and collects the car",
      "Cleaning and minor maintenance coordinated for you",
      "Handovers, driver vetting and deposit handling by Ignite",
      "No monthly fee — you keep 65% of every booking",
      "Just collect your payout; we send a statement after each trip",
    ],
  },
];

export function getPlan(planId: string): RentalPlan | undefined {
  return rentalPlans.find((p) => p.id === planId);
}

export type HostEstimateInput = {
  dailyRate: number;
  tripsPerMonth: number;
  avgDaysPerTrip: number;
};

export type HostEstimate = {
  gross: number;
  commission: number;
  monthlyFee: number;
  net: number;
};

export function estimateHostEarnings(
  plan: RentalPlan,
  input: HostEstimateInput,
): HostEstimate {
  const gross = Math.max(
    0,
    Math.round(input.dailyRate * input.tripsPerMonth * input.avgDaysPerTrip),
  );
  const commission = Math.round((gross * plan.commissionPct) / 100);
  return {
    gross,
    commission,
    monthlyFee: plan.monthlyFee,
    net: Math.max(0, gross - commission - plan.monthlyFee),
  };
}
