"use client";

import { useMemo, useState } from "react";
import CreditAvatar from "@/components/CreditAvatar";
import GalleryViewer from "@/components/GalleryViewer";
import type { Photo, PhotoCredit } from "@/lib/types";

export type LibrarySection = {
  id: string;
  credit: PhotoCredit;
  role: string;
  photos: Photo[];
};

/**
 * All crew members' photos in one Pinterest-style gallery, with a filter per
 * photographer. Photos are interleaved so the "All" view mixes everyone's
 * work rather than showing one folder after another.
 */
export default function LibraryGallery({ title, sections }: { title: string; sections: LibrarySection[] }) {
  const [filter, setFilter] = useState<string>("all");

  const all = useMemo(() => {
    const mixed: Photo[] = [];
    const longest = Math.max(0, ...sections.map((s) => s.photos.length));
    for (let i = 0; i < longest; i++) {
      for (const section of sections) {
        const photo = section.photos[i];
        if (photo) mixed.push(photo);
      }
    }
    return mixed;
  }, [sections]);

  const photos = filter === "all" ? all : (sections.find((s) => s.id === filter)?.photos ?? all);

  const chip = (key: string, label: React.ReactNode, count: number) => (
    <button
      key={key}
      type="button"
      aria-pressed={filter === key}
      onClick={() => setFilter(key)}
      className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm transition-colors ${
        filter === key ? "bg-ink text-ivory" : "border border-ink/15 text-ink hover:border-ink/40"
      }`}
    >
      {label}
      <span className={`tabular text-xs ${filter === key ? "text-ivory/70" : "text-muted"}`}>{count}</span>
    </button>
  );

  return (
    <div>
      {sections.length > 1 ? (
        <div role="group" aria-label="Show photos by" className="no-scrollbar -mx-4 mb-8 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
          {chip("all", "Everyone", all.length)}
          {sections.map((s) =>
            chip(
              s.id,
              <>
                <CreditAvatar credit={s.credit} size="h-6 w-6 text-xs" />
                {s.credit.name}
              </>,
              s.photos.length,
            ),
          )}
        </div>
      ) : null}
      {/* Remount on filter change so the viewer's layout and open photo reset. */}
      <GalleryViewer key={filter} photos={photos} title={title} />
    </div>
  );
}
