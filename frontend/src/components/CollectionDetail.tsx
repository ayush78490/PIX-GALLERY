import Link from "next/link";
import Button from "@/components/Button";
import CollectionCard from "@/components/CollectionCard";
import Container from "@/components/Container";
import FadeImage from "@/components/FadeImage";
import GalleryViewer from "@/components/GalleryViewer";
import Icon from "@/components/Icon";
import Parallax from "@/components/Parallax";
import { Monogram } from "@/components/PhotographerCard";
import Reveal from "@/components/Reveal";
import { formatDate } from "@/lib/format";
import type { Collection, Photographer } from "@/lib/types";

type CollectionDetailProps = {
  collection: Collection;
  photographer: Photographer | null;
  related: Collection[];
};

/** Shared, immersive layout for any gallery: showcase, member gallery or event gallery. */
export default function CollectionDetail({ collection, photographer, related }: CollectionDetailProps) {
  const bookingHref = `/bookings?photographer=${encodeURIComponent(photographer?.slug ?? collection.photographerSlug)}`;
  const meta = [
    { label: "Discipline", value: collection.category },
    { label: "Date", value: formatDate(collection.date) || "—" },
    { label: "Location", value: collection.location || "—" },
    { label: "Photographs", value: String(collection.imageCount) },
  ];

  return (
    <main className="flex-1">
      {/* Cinematic cover */}
      <section aria-label={collection.title} className="grain relative isolate flex min-h-[min(88svh,980px)] flex-col justify-end overflow-hidden bg-noir text-ivory">
        {collection.cover ? (
          <Parallax speed={-0.1} className="absolute -inset-y-16 inset-x-0 -z-10">
            <FadeImage src={collection.cover} alt="" priority sizes="100vw" />
          </Parallax>
        ) : null}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-noir via-noir/40 to-noir/30" />

        <Container size="wide" className="pb-14 pt-40 md:pb-20">
          <Link
            href="/galleries"
            className="animate-rise eyebrow inline-flex items-center gap-3 text-ivory/70 transition-colors hover:text-ivory"
          >
            <Icon name="arrowLeft" size={14} /> All collections
          </Link>
          <h1 className="animate-rise display-xl mt-8 max-w-6xl" style={{ ["--rise-delay" as string]: "120ms" }}>
            {collection.title}
          </h1>
          <div
            className="animate-rise mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-ivory/75"
            style={{ ["--rise-delay" as string]: "260ms" }}
          >
            <span>
              Photographed by{" "}
              <Link href={`/photographers/${collection.photographerSlug}`} className="serif-italic text-xl text-ivory hover:text-bronze-soft">
                {collection.photographerName}
              </Link>
            </span>
            <span className="hidden h-px w-10 bg-ivory/30 sm:block" aria-hidden="true" />
            <span className="eyebrow">{collection.category}</span>
          </div>
        </Container>
      </section>

      {/* Metadata + intro */}
      <section className="border-b border-ink/10">
        <Container size="wide" className="grid gap-12 py-14 md:py-20 lg:grid-cols-12">
          <dl className="grid grid-cols-2 gap-x-8 gap-y-8 sm:grid-cols-4 lg:col-span-7">
            {meta.map((item) => (
              <div key={item.label} className="border-t border-ink/15 pt-4">
                <dt className="eyebrow text-muted">{item.label}</dt>
                <dd className="tabular mt-3 font-display text-2xl leading-tight">{item.value}</dd>
              </div>
            ))}
          </dl>
          <div className="lg:col-span-4 lg:col-start-9">
            {collection.description ? (
              <p className="serif-italic text-2xl leading-snug text-ink/85">{collection.description}</p>
            ) : (
              <p className="text-sm leading-relaxed text-muted">A private gallery delivered through PixGallery, synced from Google Drive.</p>
            )}
            <div className="mt-8 flex flex-wrap gap-3">
              <Button href={bookingHref} size="sm">
                Book {collection.photographerName.split(" ")[0]}
              </Button>
              {collection.eventId ? (
                <Button href={`/events/${collection.eventId}`} variant="outline" size="sm">
                  Event details
                </Button>
              ) : null}
            </div>
          </div>
        </Container>
      </section>

      {/* Photographs */}
      <section aria-label="Photographs" className="py-6 md:py-10">
        <Container size="wide">
          <GalleryViewer
            photos={collection.photos}
            title={collection.title}
            credit={{
              name: photographer?.name ?? collection.photographerName,
              userId: photographer?.userId ?? collection.photographerUserId ?? null,
              portrait: photographer?.portrait ?? null,
              profileHref: `/photographers/${encodeURIComponent(photographer?.slug ?? collection.photographerSlug)}`,
              bookingHref,
            }}
          />
          {collection.source === "showcase" && collection.imageCount > collection.photos.length ? (
            <p className="mt-10 text-center text-xs uppercase tracking-[0.18em] text-muted">
              Showing {collection.photos.length} editor&apos;s selects of {collection.imageCount}
            </p>
          ) : null}
        </Container>
      </section>

      {/* Photographer */}
      <section aria-labelledby="author-title" className="mt-16 bg-stone py-20 md:mt-24 md:py-28">
        <Container className="grid gap-12 md:grid-cols-12 md:items-center">
          <Reveal className="relative aspect-[4/5] overflow-hidden bg-noir md:col-span-5 lg:col-span-4">
            {photographer?.portrait ? (
              <FadeImage src={photographer.portrait} alt={`Portrait of ${photographer.name}`} sizes="(min-width: 768px) 33vw, 100vw" />
            ) : (
              <Monogram name={collection.photographerName} />
            )}
          </Reveal>
          <Reveal delay={120} className="md:col-span-7 lg:col-span-6 lg:col-start-6">
            <p className="eyebrow text-bronze">Behind the lens</p>
            <h2 id="author-title" className="display-md mt-5">
              {collection.photographerName}
            </h2>
            {photographer ? (
              <p className="mt-3 text-sm text-muted">
                {photographer.specialty}
                {photographer.location ? ` · ${photographer.location}` : ""}
              </p>
            ) : null}
            {photographer?.bio ? <p className="mt-6 max-w-lg text-base leading-relaxed text-ink/80">{photographer.bio}</p> : null}
            <div className="mt-10 flex flex-wrap gap-3">
              <Button href={bookingHref}>Request a booking</Button>
              <Button href={`/photographers/${collection.photographerSlug}`} variant="outline">
                View portfolio
              </Button>
            </div>
          </Reveal>
        </Container>
      </section>

      {related.length > 0 ? (
        <section aria-labelledby="related-title" className="py-20 md:py-28">
          <Container>
            <div className="flex items-end justify-between gap-6">
              <h2 id="related-title" className="display-md">
                More <span className="serif-italic">stories</span>
              </h2>
              <Link href="/galleries" className="eyebrow hidden items-center gap-3 border-b border-ink pb-1 hover:text-bronze sm:inline-flex">
                All collections <Icon name="arrowRight" size={14} />
              </Link>
            </div>
            <div className="mt-12 grid gap-12 md:grid-cols-3 md:gap-8">
              {related.slice(0, 3).map((item, index) => (
                <Reveal key={item.id} delay={index * 100} className={index === 1 ? "md:mt-16" : ""}>
                  <CollectionCard collection={item} aspect={index === 1 ? "aspect-[3/4]" : "aspect-[4/5]"} sizes="(min-width: 768px) 33vw, 100vw" />
                </Reveal>
              ))}
            </div>
          </Container>
        </section>
      ) : null}
    </main>
  );
}
