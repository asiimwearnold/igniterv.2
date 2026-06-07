"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Agent = { id: string; name: string; email: string; role: string };

const AgentCtx = createContext<Agent | null>(null);

export function AgentProvider({ children }: { children: React.ReactNode }) {
  const [agent, setAgent] = useState<Agent | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => {
        if (!res.ok) throw new Error("Unauthorized");
        return res.json();
      })
      .then(setAgent)
      .catch(() => router.push("/dashboard/login"));
  }, [router]);

  return <AgentCtx.Provider value={agent}>{children}</AgentCtx.Provider>;
}

export const useAgent = () => useContext(AgentCtx);
