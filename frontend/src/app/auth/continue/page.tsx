"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import Loader from "@/components/Loader";
import { getSession, notifyAuthChanged } from "@/lib/auth-client";
import { clearViewSite, homeFor } from "@/lib/roles";

/** Where Google sign-in returns: sends each account to its home (studio, planner or the site). */
export default function ContinuePage() {
  const router = useRouter();

  useEffect(() => {
    clearViewSite();
    notifyAuthChanged();
    getSession()
      .then((session) => router.replace(session?.user ? homeFor(session.user.role) : "/auth/login"))
      .catch(() => router.replace("/auth/login"));
  }, [router]);

  return (
    <main className="flex-1 py-24">
      <Loader label="Signing you in" showLabel />
    </main>
  );
}
