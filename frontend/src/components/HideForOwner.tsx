"use client";

import { useEffect, useState, type ReactNode } from "react";
import { getSession } from "@/lib/auth-client";

type HideForOwnerProps = {
  /** User id of the profile owner. When the signed-in user matches, children are hidden. */
  ownerUserId?: string | null;
  children: ReactNode;
  /** Optional content shown to the owner instead. */
  ownerFallback?: ReactNode;
};

export default function HideForOwner({ ownerUserId, children, ownerFallback = null }: HideForOwnerProps) {
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    if (!ownerUserId) return;
    let active = true;
    getSession()
      .then((session) => {
        if (active) setIsOwner(session?.user?.id === ownerUserId);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [ownerUserId]);

  return <>{isOwner ? ownerFallback : children}</>;
}
