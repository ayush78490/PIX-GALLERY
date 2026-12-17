"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Renders its children except on the given route prefixes (e.g. no marketing footer on dashboards). */
export default function RouteGate({ hideOn, children }: { hideOn: string[]; children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const hidden = hideOn.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  return hidden ? null : <>{children}</>;
}
