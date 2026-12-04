"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import FadeImage from "@/components/FadeImage";
import Icon from "@/components/Icon";
import PhotographerCard from "@/components/PhotographerCard";
import { CATEGORIES, type Category, type Photographer } from "@/lib/types";

type View = "portraits" | "index";

const VARIANTS = ["tall", "square", "tall", "square", "tall", "tall"] as const;

export default function PhotographersBrowser({ photographers }: { photographers: Photographer[] }) {
  const [category, setCategory] = useState<Category | null>(null);
  const [view, setView] = useState<View>("portraits");
  const [hovered, setHovered] = useState<Photographer | null>(null);

  const available = useMemo(
    () => CATEGORIES.filter((c) => photographers.some((p) => p.categories.includes(c))),
    [photographers],
  );
  const visible = useMemo(
    () => (category ? photographers.filter((p) => p.categories.includes(category)) : photographers),
    [category, photographers],
  );

  const chip = (active: boolean) =>
    `shrink-0 border px-4 py-2 text-xs uppercase tracking-[0.16em] transition-colors duration-500 ${
      active ? "border-ink bg-ink text-ivory" : "border-ink/15 hover:border-ink"
    }`;

  return (
    <div>
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filter by discipline">
          <button type="button" className={chip(category === null)} aria-pressed={category === null} onClick={() => setCategory(null)}>
            All
          </button>
          {available.map((c) => (
            <button key={c} type="button" className={chip(category === c)} aria-pressed={category === c} onClick={() => setCategory(c)}>
              {c}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4 text-xs uppercase tracking-[0.16em]" role="group" aria-label="View">
          {(["portraits", "index"] as View[]).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={view === option}
              onClick={() => setView(option)}
              className={`flex items-center gap-2 transition-colors ${view === option ? "text-ink" : "text-muted hover:text-ink"}`}
            >
              <Icon name={option === "portraits" ? "grid" : "menu"} size={14} />
              {option}
            </button>
          ))}
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {visible.length} photographers shown
      </p>

      {view === "portraits" ? (
        <div key={`grid-${category}`} className="animate-fade mt-14 grid gap-x-8 gap-y-20 sm:grid-cols-2 lg:grid-cols-3 md:mt-20">
          {visible.map((photographer, index) => (
            <div key={photographer.id} className={index % 3 === 1 ? "lg:mt-24" : index % 3 === 2 ? "lg:mt-10" : ""}>
              <PhotographerCard photographer={photographer} index={index} variant={VARIANTS[index % VARIANTS.length]} />
            </div>
          ))}
        </div>
      ) : (
        <div key={`index-${category}`} className="animate-fade relative mt-14 md:mt-20">
          {/* Floating preview follows the hovered row on desktop */}
          <div className="pointer-events-none fixed right-[6vw] top-1/2 z-10 hidden aspect-[4/5] w-[22vw] max-w-[340px] -translate-y-1/2 overflow-hidden lg:block">
            {hovered?.portrait ? (
              <div key={hovered.id} className="animate-fade absolute inset-0">
                <FadeImage src={hovered.portrait} alt="" sizes="340px" />
              </div>
            ) : null}
          </div>
          <ul className="border-t border-ink/15">
            {visible.map((photographer, index) => (
              <li key={photographer.id} className="border-b border-ink/15">
                <Link
                  href={`/photographers/${photographer.slug}`}
                  onMouseEnter={() => setHovered(photographer)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(photographer)}
                  onBlur={() => setHovered(null)}
                  className="group grid grid-cols-[2.5rem_1fr_auto] items-baseline gap-4 py-6 md:grid-cols-[3rem_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:py-8"
                >
                  <span className="tabular text-xs text-muted">{String(index + 1).padStart(2, "0")}</span>
                  <span className="font-display text-3xl leading-none transition-transform duration-700 ease-editorial group-hover:translate-x-2 md:text-5xl">
                    {photographer.name}
                  </span>
                  <span className="hidden text-sm text-muted md:block">{photographer.specialty}</span>
                  <span className="hidden text-sm text-muted md:block">{photographer.location}</span>
                  <Icon name="arrowUpRight" size={20} className="text-muted transition-all duration-500 group-hover:rotate-45 group-hover:text-ink" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {visible.length === 0 ? (
        <div className="py-24 text-center">
          <p className="font-display text-3xl">No photographers in this discipline yet.</p>
          <button type="button" onClick={() => setCategory(null)} className="mt-4 text-sm underline underline-offset-4">
            Show everyone
          </button>
        </div>
      ) : null}
    </div>
  );
}
