import Link from "next/link";
import FadeImage from "@/components/FadeImage";
import Icon from "@/components/Icon";
import { formatDate } from "@/lib/format";
import type { Collection } from "@/lib/types";

type CollectionCardProps = {
  collection: Collection;
  /** Tailwind aspect class, e.g. "aspect-[4/5]". */
  aspect?: string;
  sizes?: string;
  priority?: boolean;
  tone?: "light" | "dark";
};

export default function CollectionCard({
  collection,
  aspect = "aspect-[4/5]",
  sizes = "(min-width: 1024px) 40vw, 100vw",
  priority = false,
  tone = "light",
}: CollectionCardProps) {
  const date = formatDate(collection.date, "month");
  const muted = tone === "dark" ? "text-ivory/60" : "text-muted";

  return (
    <article className="group">
      <Link href={collection.href} className="block" aria-label={`Open the ${collection.title} gallery`}>
        <div className={`relative overflow-hidden bg-stone ${aspect}`}>
          {collection.cover ? (
            <FadeImage src={collection.cover} alt={collection.title} sizes={sizes} priority={priority} imgClassName="img-zoom" />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-noir text-ivory/70">
              <Icon name="images" size={28} />
              <span className="eyebrow">Syncing from Drive</span>
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 bg-black/0 transition-colors duration-700 group-hover:bg-black/25" />
          <div className="pointer-events-none absolute left-4 top-4 flex gap-2">
            <span className="eyebrow bg-ivory/90 px-2.5 py-1.5 text-[0.625rem] text-ink backdrop-blur">{collection.category}</span>
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex translate-y-3 items-center justify-between p-5 text-ivory opacity-0 transition-all duration-700 ease-editorial group-hover:translate-y-0 group-hover:opacity-100">
            <span className="eyebrow">View gallery</span>
            <span className="tabular flex items-center gap-2 text-xs">
              <Icon name="images" size={15} />
              {collection.imageCount}
            </span>
          </div>
        </div>
      </Link>
      <div className="mt-5">
        <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.6875rem] uppercase tracking-[0.18em] ${muted}`}>
          {date ? <span>{date}</span> : null}
          {date && collection.location ? <span aria-hidden="true">·</span> : null}
          {collection.location ? <span>{collection.location}</span> : null}
        </div>
        <h3 className="mt-3 font-display text-[1.75rem] leading-[1.05] md:text-[2rem]">
          <Link href={collection.href} className="link-underline">
            {collection.title}
          </Link>
        </h3>
        <p className={`mt-2 text-sm ${muted}`}>
          by{" "}
          <Link
            href={`/photographers/${collection.photographerSlug}`}
            className={`serif-italic text-base transition-colors ${tone === "dark" ? "text-ivory/85 hover:text-ivory" : "text-ink/80 hover:text-ink"}`}
          >
            {collection.photographerName}
          </Link>
          <span className="tabular"> · {collection.imageCount} images</span>
        </p>
      </div>
    </article>
  );
}
