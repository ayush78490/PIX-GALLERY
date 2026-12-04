"use client";

import { useMemo, useState } from "react";
import CollectionCard from "@/components/CollectionCard";
import { CATEGORIES, type Category, type Collection } from "@/lib/types";

type CollectionsBrowserProps = {
  collections: Collection[];
  initialCategory?: Category | null;
};

/** Rhythm of spans/aspects so the grid never reads as a uniform wall of rectangles. */
const RHYTHM = [
  { span: "md:col-span-7", aspect: "aspect-[4/3]" },
  { span: "md:col-span-5", aspect: "aspect-[4/5]" },
  { span: "md:col-span-4", aspect: "aspect-[3/4]" },
  { span: "md:col-span-4", aspect: "aspect-square" },
  { span: "md:col-span-4", aspect: "aspect-[3/4]" },
  { span: "md:col-span-5", aspect: "aspect-[4/5]" },
  { span: "md:col-span-7", aspect: "aspect-[4/3]" },
];

export default function CollectionsBrowser({ collections, initialCategory = null }: CollectionsBrowserProps) {
  const [category, setCategory] = useState<Category | null>(initialCategory);

  const available = useMemo(() => CATEGORIES.filter((c) => collections.some((item) => item.category === c)), [collections]);
  const visible = useMemo(
    () => (category ? collections.filter((item) => item.category === category) : collections),
    [category, collections],
  );

  function select(next: Category | null) {
    setCategory(next);
    const url = new URL(window.location.href);
    if (next) url.searchParams.set("category", next);
    else url.searchParams.delete("category");
    window.history.replaceState(window.history.state, "", url);
  }

  const chip = (active: boolean) =>
    `shrink-0 border px-4 py-2 text-xs uppercase tracking-[0.16em] transition-colors duration-500 ${
      active ? "border-ink bg-ink text-ivory" : "border-ink/15 hover:border-ink"
    }`;

  return (
    <div>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filter by discipline">
        <button type="button" className={chip(category === null)} aria-pressed={category === null} onClick={() => select(null)}>
          All <span className="tabular ml-1 opacity-60">{collections.length}</span>
        </button>
        {available.map((c) => (
          <button key={c} type="button" className={chip(category === c)} aria-pressed={category === c} onClick={() => select(c)}>
            {c}
          </button>
        ))}
      </div>

      <p className="sr-only" aria-live="polite">
        {visible.length} collections shown
      </p>

      <div key={category ?? "all"} className="animate-fade mt-14 grid gap-x-8 gap-y-16 md:mt-20 md:grid-cols-12 md:gap-x-10 md:gap-y-24">
        {visible.map((collection, index) => {
          const rhythm = RHYTHM[index % RHYTHM.length];
          return (
            <div key={collection.id} className={`${rhythm.span} ${index % 3 === 1 ? "md:mt-20" : ""}`}>
              <CollectionCard
                collection={collection}
                aspect={rhythm.aspect}
                priority={index < 2}
                sizes={rhythm.span.includes("7") ? "(min-width: 768px) 58vw, 100vw" : "(min-width: 768px) 40vw, 100vw"}
              />
            </div>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <div className="py-24 text-center">
          <p className="font-display text-3xl">Nothing here yet.</p>
          <button type="button" onClick={() => select(null)} className="mt-4 text-sm underline underline-offset-4">
            Show all collections
          </button>
        </div>
      ) : null}
    </div>
  );
}
