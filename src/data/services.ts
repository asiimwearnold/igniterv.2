import type { SubmissionType } from "@/lib/types";
import type { TablerIcon } from "@tabler/icons-react";
import {
  IconBuilding,
  IconCar,
  IconCertificate,
  IconCoin,
  IconEngine,
  IconExchange,
  IconId,
  IconKey,
  IconShieldCheck,
  IconSteeringWheel,
  IconTool,
  IconTruck,
} from "@tabler/icons-react";

export type Service = {
  icon: TablerIcon;
  title: string;
  description: string;
  href: string;
  cta: string;
  inquiryType?: SubmissionType;
};

export const services: Service[] = [
  {
    icon: IconCar,
    title: "Car Sales",
    description:
      "New and pre-owned vehicles hand-picked for reliability. Transparent pricing with no hidden costs.",
    href: "#cars",
    cta: "View inventory",
    inquiryType: "car_inquiry",
  },
  {
    icon: IconKey,
    title: "Car Rental",
    description:
      "Daily and weekly car hire with transparent rates. Book online with instant price estimates and flexible pick-up.",
    href: "/rent",
    cta: "Book a rental",
  },
  {
    icon: IconTool,
    title: "Car Equipment",
    description:
      "Roof boxes, child seats, dash cams, tyres, tools and car care kits — buy outright or rent for your trip.",
    href: "/equipment",
    cta: "Shop equipment",
  },
  {
    icon: IconEngine,
    title: "Mechanics & Garage",
    description:
      "Verified garages and mobile mechanics for servicing, diagnostics, brakes, tyres, electrical and bodywork. Book a slot online.",
    href: "/mechanics",
    cta: "Find a mechanic",
  },
  {
    icon: IconSteeringWheel,
    title: "Driving School",
    description:
      "Beginner to advanced courses with certified instructors. Theory and practical on real Kampala roads.",
    href: "#school",
    cta: "See packages",
    inquiryType: "enrollment",
  },
  {
    icon: IconCoin,
    title: "Vehicle Financing",
    description:
      "Flexible payment plans and bank partnerships. Get pre-approved before you choose your car.",
    href: "#contact",
    cta: "Apply now",
    inquiryType: "financing",
  },
  {
    icon: IconShieldCheck,
    title: "Insurance Assistance",
    description:
      "Third-party and comprehensive cover from trusted insurers. We handle quotes and paperwork.",
    href: "#contact",
    cta: "Get a quote",
    inquiryType: "insurance",
  },
  {
    icon: IconExchange,
    title: "Trade-In & Valuation",
    description:
      "Upgrade your ride. Free vehicle valuation and fair trade-in offers toward your next purchase.",
    href: "#contact",
    cta: "Value my car",
    inquiryType: "trade_in",
  },
  {
    icon: IconTruck,
    title: "Fleet Sales",
    description:
      "Bulk vehicle supply for businesses, NGOs, and government. Custom specs and delivery schedules.",
    href: "#contact",
    cta: "Request fleet quote",
    inquiryType: "fleet",
  },
  {
    icon: IconId,
    title: "License Processing",
    description:
      "Learner permits, provisional licenses, and renewals. We guide you through UNEB and URA steps.",
    href: "#contact",
    cta: "Start application",
    inquiryType: "license_help",
  },
  {
    icon: IconBuilding,
    title: "Corporate Training",
    description:
      "Defensive driving and fleet safety programs for company drivers. On-site or at our facility.",
    href: "#contact",
    cta: "Book training",
    inquiryType: "corporate_training",
  },
  {
    icon: IconTool,
    title: "After-Sales Support",
    description:
      "Registration, servicing referrals, and warranty guidance long after you drive off the lot.",
    href: "#contact",
    cta: "Learn more",
    inquiryType: "lead",
  },
  {
    icon: IconCertificate,
    title: "Test Drives",
    description:
      "Experience your shortlisted vehicles on Kampala roads before you commit. Book a slot online.",
    href: "#cars",
    cta: "Book test drive",
    inquiryType: "test_drive",
  },
];
