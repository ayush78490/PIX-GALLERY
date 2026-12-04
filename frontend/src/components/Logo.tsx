"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import LogoMark from "@/components/LogoMark";

type LogoProps = {
  className?: string;
  onClick?: () => void;
  /**
   * "dark" = ink mark (on light backgrounds), "light" = white mark (on dark).
   * When set, switching tone animates: the new color irises open from the
   * centre while the mark gives a short aperture twist. When omitted, the mark
   * simply uses the current text color.
   */
  tone?: "dark" | "light";
};

/** Brand lockup: aperture/gallery mark + serif "Pix" + italic "Gallery". */
export default function Logo({ className = "", onClick, tone }: LogoProps) {
  const markRef = useRef<HTMLSpanElement>(null);
  const previousTone = useRef(tone);

  useEffect(() => {
    if (previousTone.current === tone) return;
    previousTone.current = tone;
    const el = markRef.current;
    if (!el || typeof el.animate !== "function") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.animate(
      [
        { transform: "rotate(-72deg) scale(0.82)" },
        { transform: "rotate(6deg) scale(1.04)", offset: 0.7 },
        { transform: "none" },
      ],
      { duration: 750, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }, [tone]);

  return (
    <Link href="/" onClick={onClick} className={`group inline-flex items-center gap-3 ${className}`} aria-label="PixGallery home">
      <span ref={markRef} className="relative inline-block h-[30px] w-[30px] shrink-0">
        <span className="absolute inset-0 transition-transform duration-700 ease-editorial group-hover:-rotate-12">
          {tone ? (
            <>
              <LogoMark className="logo-tone-layer text-ink" data-active={tone === "dark"} />
              <LogoMark className="logo-tone-layer text-ivory" data-active={tone === "light"} />
            </>
          ) : (
            <LogoMark className="h-full w-full" />
          )}
        </span>
      </span>
      <span className="font-display text-[1.6rem] leading-none tracking-tight">
        Pix<span className="serif-italic">Gallery</span>
      </span>
    </Link>
  );
}
