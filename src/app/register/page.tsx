import type { Metadata } from "next";
import { Suspense } from "react";
import SiteLayout from "@/components/SiteLayout";
import AuthPanel from "@/components/AuthPanel";

export const metadata: Metadata = {
  title: "Create Account — Ignite RV",
  description: "Create a free Ignite RV account to save cars, track bookings and orders, and book faster.",
};

export default function RegisterPage() {
  return (
    <SiteLayout>
      <Suspense>
        <AuthPanel mode="register" />
      </Suspense>
    </SiteLayout>
  );
}
