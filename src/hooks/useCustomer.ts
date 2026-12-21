"use client";

import { useEffect, useState } from "react";
import { fetchJsonCachedOptional } from "@/lib/client-cache";

export type SessionCustomer = {
  id: string;
  name: string;
  email: string;
  phone: string;
};

/**
 * Signed-in customer details for prefilling forms (null while signed out).
 * Uses the shared client cache so pages don't refetch on every mount.
 */
export function useCustomer(): SessionCustomer | null {
  const [customer, setCustomer] = useState<SessionCustomer | null>(null);
  useEffect(() => {
    let active = true;
    fetchJsonCachedOptional<{ customer: SessionCustomer | null }>(
      "/api/auth/customer/me",
      { customer: null },
      3000,
    )
      .then((json) => {
        if (active) setCustomer(json.customer ?? null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return customer;
}
