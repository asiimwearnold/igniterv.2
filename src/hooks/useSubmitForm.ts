"use client";

import { useState } from "react";
import type { SubmissionType } from "@/lib/types";

type SubmitPayload = {
  type: SubmissionType;
  name: string;
  phone: string;
  email?: string;
  message?: string;
  metadata?: Record<string, string>;
};

export function useSubmitForm() {
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  async function submit(payload: SubmitPayload) {
    setLoading(true);
    setToast(null);

    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Submission failed");
      }

      setToast({
        type: "success",
        message: "Thank you! Our team will contact you shortly.",
      });
      return true;
    } catch (err) {
      setToast({
        type: "error",
        message:
          err instanceof Error ? err.message : "Something went wrong. Try again.",
      });
      return false;
    } finally {
      setLoading(false);
    }
  }

  function dismissToast() {
    setToast(null);
  }

  return { submit, loading, toast, dismissToast };
}
