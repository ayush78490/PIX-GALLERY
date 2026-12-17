"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Loader from "@/components/Loader";
import { getSession, getStoredAuthToken } from "@/lib/auth-client";
import { dashboardFor, prefersSite, rememberViewSite } from "@/lib/roles";

/**
 * On the home page: photographers and event companies land on their dashboard
 * instead of the public site. "/?view=site" (or a "View public site" link
 * earlier in the tab) opts out for the rest of the session.
 */
export default function ProHomeRedirect() {
  const router = useRouter();
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("view") === "site") {
      rememberViewSite();
      return;
    }
    if (prefersSite()) return;

    let active = true;
    // Cover the page only when we already know someone is signed in, so
    // signed-out visitors never see a loader.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reflects a synchronous localStorage check
    setChecking(Boolean(getStoredAuthToken()));
    getSession()
      .then((session) => {
        if (!active) return;
        const destination = dashboardFor(session?.user?.role);
        if (destination) router.replace(destination);
        else setChecking(false);
      })
      .catch(() => active && setChecking(false));
    return () => {
      active = false;
    };
  }, [router]);

  return checking ? (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ivory" aria-live="polite">
      <Loader label="Opening your dashboard" />
    </div>
  ) : null;
}
