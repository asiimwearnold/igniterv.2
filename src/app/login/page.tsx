import type { Metadata } from "next";
import { Suspense } from "react";
import SiteLayout from "@/components/SiteLayout";
import AuthPanel from "@/components/AuthPanel";

export const metadata: Metadata = {
  title: "Sign In | Ignite RV",
  description: "Sign in to your Ignite RV account to manage bookings, orders, saved cars and searches.",
};

export default function LoginPage() {
  return (
    <SiteLayout>
      <Suspense>
        <AuthPanel mode="login" />
      </Suspense>
    </SiteLayout>
  );
}
