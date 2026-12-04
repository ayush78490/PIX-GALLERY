"use client";

import { useEffect } from "react";

/**
 * Flags <html data-hydrated> once React is running. Until then, globals.css
 * force-shows scroll reveals and fading images after a short delay, so a page
 * whose JavaScript fails to load or hydrate is never left blank.
 */
export default function HydrationMarker() {
  useEffect(() => {
    document.documentElement.setAttribute("data-hydrated", "");
  }, []);
  return null;
}
