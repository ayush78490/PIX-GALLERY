import Link from "next/link";
import FadeImage from "@/components/FadeImage";
import Icon from "@/components/Icon";
import type { Photographer } from "@/lib/types";

type PhotographerCardProps = {
  photographer: Photographer;
  index?: number;
  /** Aspect / composition variant to keep editorial grids from repeating. */
  variant?: "tall" | "wide" | "square";
  sizes?: string;
  showBio?: boolean;
};

const aspect = {
  tall: "aspect-[4/5]",
  wide: "aspect-[5/4] md:aspect-[16/11]",
  square: "aspect-square",
};

export function Monogram({ name, className = "" }: { name: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
  return (
    <div className={`absolute inset-0 flex items-center justify-center bg-noir text-ivory ${className}`}>
      <span className="serif-italic text-[clamp(4rem,10vw,8rem)] leading-none text-ivory/90">{initials || "P"}</span>
    </div>
  );
}

export default function PhotographerCard({
  photographer,
  index,
  variant = "tall",
  sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
  showBio = true,
}: PhotographerCardProps) {
  const href = `/photographers/${photographer.slug}`;
  const image = photographer.portrait ?? photographer.cover;

  return (
    <article className="group relative">
      <Link href={href} className="block focus-visible:outline-offset-4" aria-label={`View ${photographer.name}'s portfolio`}>
        <div className={`relative overflow-hidden bg-stone ${aspect[variant]}`}>
          {image ? (
            <FadeImage src={image} alt={`Portrait of ${photographer.name}`} sizes={sizes} imgClassName="img-zoom" />
          ) : (
            <Monogram name={photographer.name} />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/0 to-black/0 opacity-70 transition-opacity duration-700 group-hover:opacity-100" />
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-5 text-ivory md:p-6">
            <span className="eyebrow translate-y-2 opacity-0 transition-all duration-700 ease-editorial group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
              View portfolio
            </span>
            <span className="flex h-11 w-11 items-center justify-center rounded-full border border-ivory/50 transition-all duration-700 ease-editorial group-hover:rotate-45 group-hover:bg-ivory group-hover:text-ink">
              <Icon name="arrowUpRight" size={18} />
            </span>
          </div>
        </div>
      </Link>

      <div className="mt-5 flex items-start justify-between gap-6">
        <div className="min-w-0">
          {typeof index === "number" ? (
            <p className="tabular mb-2 text-xs text-muted">{String(index + 1).padStart(2, "0")}</p>
          ) : null}
          <h3 className="font-display text-3xl leading-none transition-transform duration-700 ease-editorial group-hover:translate-x-1 md:text-[2.15rem]">
            <Link href={href}>{photographer.name}</Link>
          </h3>
          <p className="mt-3 text-sm text-ink/80">{photographer.specialty}</p>
        </div>
        <div className="shrink-0 text-right">
          {photographer.location ? (
            <p className="flex items-center justify-end gap-1.5 text-xs text-muted">
              <Icon name="pin" size={13} />
              {photographer.location}
            </p>
          ) : null}
          <p className="tabular mt-2 text-xs text-muted">
            {photographer.collections} {photographer.collections === 1 ? "collection" : "collections"}
          </p>
        </div>
      </div>

      {showBio && photographer.bio ? (
        <p className="mt-4 line-clamp-2 max-w-md text-sm leading-relaxed text-muted">{photographer.bio}</p>
      ) : null}

      {photographer.instagram || photographer.website ? (
        <div className="mt-4 flex gap-4 text-muted">
          {photographer.instagram ? (
            <a
              href={photographer.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-ink"
              aria-label={`${photographer.name} on Instagram`}
            >
              <Icon name="instagram" size={18} />
            </a>
          ) : null}
          {photographer.website ? (
            <a
              href={photographer.website.startsWith("http") ? photographer.website : `https://${photographer.website}`}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-ink"
              aria-label={`${photographer.name}'s website`}
            >
              <Icon name="globe" size={18} />
            </a>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
