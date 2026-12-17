"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getSession, type AuthSession } from "@/lib/auth-client";
import { dashboardFor } from "@/lib/roles";

export type GuardState = "loading" | "ready" | "signed-out";

/**
 * Lets a page through only for the given role. Signed-out visitors get
 * "signed-out"; other roles are sent to their own dashboard.
 */
export function useRoleGuard(role: string) {
  const router = useRouter();
  const [state, setState] = useState<GuardState>("loading");
  const [user, setUser] = useState<NonNullable<AuthSession["user"]> | null>(null);

  useEffect(() => {
    let cancelled = false;
    getSession()
      .catch(() => null)
      .then((session) => {
        if (cancelled) return;
        if (!session?.user) {
          setState("signed-out");
        } else if (session.user.role !== role) {
          router.replace(dashboardFor(session.user.role) ?? "/dashboard");
        } else {
          setUser(session.user);
          setState("ready");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [role, router]);

  return { state, user };
}
