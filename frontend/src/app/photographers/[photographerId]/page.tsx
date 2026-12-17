import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Button from "@/components/Button";
import CollectionCard from "@/components/CollectionCard";
import CoverEditor from "@/components/CoverEditor";
import Container from "@/components/Container";
import FadeImage from "@/components/FadeImage";
import GalleryViewer from "@/components/GalleryViewer";
import HideForOwner from "@/components/HideForOwner";
import HirePhotographerButton from "@/components/HirePhotographerButton";
import Icon from "@/components/Icon";
import Parallax from "@/components/Parallax";
import PhotographerOwnerPanel from "@/components/PhotographerOwnerPanel";
import PhotographerPackages from "@/components/PhotographerPackages";
import { Monogram } from "@/components/PhotographerCard";
import Reveal from "@/components/Reveal";
import { findPhotographer, getAllCollections, getDrivePhotos } from "@/lib/api";
import { fetchPlans, formatInr, startingPrice } from "@/lib/plans";
import { showcasePortfolio } from "@/lib/showcase";

export const dynamic = "force-dynamic";

type PhotographerProfileProps = {
  params: Promise<{ photographerId: string }>;
};

export async function generateMetadata({ params }: PhotographerProfileProps): Promise<Metadata> {
  const { photographerId } = await params;
  const photographer = await findPhotographer(photographerId);
  return photographer
    ? { title: photographer.name, description: `${photographer.specialty}${photographer.location ? ` — ${photographer.location}` : ""}` }
    : { title: "Photographer not found" };
}

export default async function PhotographerProfile({ params }: PhotographerProfileProps) {
  const { photographerId } = await params;
  const photographer = await findPhotographer(photographerId);

  if (!photographer) {
    notFound();
  }

  const collections = (await getAllCollections()).filter(
    (c) => c.photographerSlug === photographer.slug || (photographer.userId && c.photographerUserId === photographer.userId),
  );
  // A linked Drive folder is the photographer's own portfolio: show all of it.
  const [portfolio, plans] = await Promise.all([
    getDrivePhotos(photographer.portfolioDriveFolderId, photographer.name),
    photographer.source === "member" && photographer.userId ? fetchPlans(photographer.userId) : Promise.resolve(null),
  ]);
  const fromPrice = startingPrice(plans);
  const featured =
    photographer.source === "showcase"
      ? showcasePortfolio(photographer.slug)
      : portfolio.length > 0
        ? portfolio
        : collections.flatMap((c) => c.photos).slice(0, 18);
  const heroImage = photographer.cover ?? featured[0]?.full ?? collections[0]?.cover ?? photographer.portrait;
  const bookingHref = `/bookings?photographer=${encodeURIComponent(photographer.slug)}`;
  const [firstName] = photographer.name.split(" ");

  const details = [
    { label: "Discipline", value: photographer.specialty },
    photographer.location ? { label: "Based in", value: photographer.location } : null,
    fromPrice
      ? { label: "Packages", value: `From ${formatInr(fromPrice)}` }
      : photographer.pricing
        ? { label: "Investment", value: photographer.pricing }
        : null,
    { label: "Collections", value: String(collections.length) },
  ].filter((item): item is { label: string; value: string } => item !== null);

  return (
    <main className="flex-1">
      {/* Hero */}
      <section aria-label={photographer.name} className="grain relative isolate flex min-h-[min(92svh,1000px)] flex-col justify-end overflow-hidden bg-noir text-ivory">
        {heroImage ? (
          <Parallax speed={-0.1} className="absolute -inset-y-16 inset-x-0 -z-10">
            <FadeImage src={heroImage} alt="" priority sizes="100vw" />
          </Parallax>
        ) : null}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-noir via-noir/45 to-noir/25" />

        <Container size="wide" className="grid gap-10 pb-14 pt-40 md:pb-20 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-9">
            <div className="animate-rise flex flex-wrap items-center gap-4">
              <span className="eyebrow text-ivory/70">{photographer.specialty}</span>
              <span
                className={`inline-flex items-center gap-2 border px-3 py-1 text-[0.6875rem] uppercase tracking-[0.16em] ${
                  photographer.available ? "border-ivory/30 text-ivory/85" : "border-ivory/20 text-ivory/55"
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${photographer.available ? "bg-[#8fbf8f]" : "bg-ivory/40"}`} aria-hidden="true" />
                {photographer.available ? "Accepting commissions" : "Fully booked this season"}
              </span>
            </div>
            <h1 className="animate-rise display-xl mt-8" style={{ ["--rise-delay" as string]: "120ms" }}>
              {photographer.name.split(" ").length > 1 ? (
                <>
                  {photographer.name.split(" ").slice(0, -1).join(" ")}{" "}
                  <span className="serif-italic text-bronze-soft">{photographer.name.split(" ").slice(-1)}</span>
                </>
              ) : (
                photographer.name
              )}
            </h1>
            {photographer.location ? (
              <p className="animate-rise mt-6 flex items-center gap-2 text-ivory/70" style={{ ["--rise-delay" as string]: "240ms" }}>
                <Icon name="pin" size={16} /> {photographer.location}
              </p>
            ) : null}
          </div>
          <div className="animate-rise flex flex-wrap gap-3 lg:col-span-3 lg:justify-end" style={{ ["--rise-delay" as string]: "360ms" }}>
            <HideForOwner
              ownerUserId={photographer.userId}
              ownerFallback={
                photographer.source === "member" ? (
                  <CoverEditor photos={portfolio} currentCoverId={photographer.coverDriveFileId ?? null} />
                ) : null
              }
            >
              <Button href={bookingHref} variant="inverse">
                Book {firstName}
              </Button>
              {photographer.source === "member" ? (
                <HirePhotographerButton photographerUserId={photographer.userId} photographerName={photographer.name} />
              ) : null}
            </HideForOwner>
            {photographer.email ? (
              <Button href={`mailto:${photographer.email}`} variant="outlineLight" external>
                Contact
              </Button>
            ) : null}
          </div>
        </Container>
      </section>

      {photographer.source === "member" ? (
        <Container>
          <PhotographerOwnerPanel photographerId={photographer.slug} />
        </Container>
      ) : null}

      {/* Biography */}
      <section aria-labelledby="bio-title" className="py-20 md:py-32">
        <Container className="grid gap-14 md:grid-cols-12">
          <Reveal className="relative aspect-[4/5] overflow-hidden bg-stone md:col-span-5 lg:col-span-4">
            {photographer.portrait ? (
              <FadeImage src={photographer.portrait} alt={`Portrait of ${photographer.name}`} sizes="(min-width: 768px) 33vw, 100vw" />
            ) : (
              <Monogram name={photographer.name} />
            )}
          </Reveal>
          <Reveal delay={120} className="md:col-span-7 lg:col-span-7 lg:col-start-6">
            <p className="eyebrow text-bronze">About</p>
            <h2 id="bio-title" className="display-md mt-5">
              A way of <span className="serif-italic">seeing.</span>
            </h2>
            <p className="mt-8 max-w-2xl font-display text-2xl font-light leading-snug text-ink/85 md:text-[1.75rem]">
              {photographer.bio ||
                `${photographer.name} is a PixGallery photographer working in ${photographer.specialty.toLowerCase()}. Get in touch to discuss your project.`}
            </p>

            <dl className="mt-12 grid grid-cols-2 gap-x-8 gap-y-8 lg:grid-cols-4">
              {details.map((item) => (
                <div key={item.label} className="border-t border-ink/15 pt-4">
                  <dt className="eyebrow text-muted">{item.label}</dt>
                  <dd className="mt-3 text-sm leading-snug">{item.value}</dd>
                </div>
              ))}
            </dl>

            {photographer.email || photographer.phone || photographer.website || photographer.instagram ? (
              <ul className="mt-10 flex flex-wrap gap-x-8 gap-y-4 text-sm">
                {photographer.email ? (
                  <li>
                    <a href={`mailto:${photographer.email}`} className="link-underline inline-flex items-center gap-2">
                      <Icon name="mail" size={16} /> {photographer.email}
                    </a>
                  </li>
                ) : null}
                {photographer.phone ? (
                  <li>
                    <a href={`tel:${photographer.phone.replace(/\s+/g, "")}`} className="link-underline inline-flex items-center gap-2">
                      <Icon name="phone" size={16} /> {photographer.phone}
                    </a>
                  </li>
                ) : null}
                {photographer.website ? (
                  <li>
                    <a
                      href={photographer.website.startsWith("http") ? photographer.website : `https://${photographer.website}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="link-underline inline-flex items-center gap-2"
                    >
                      <Icon name="globe" size={16} /> Website
                    </a>
                  </li>
                ) : null}
                {photographer.instagram ? (
                  <li>
                    <a href={photographer.instagram} target="_blank" rel="noopener noreferrer" className="link-underline inline-flex items-center gap-2">
                      <Icon name="instagram" size={16} /> Instagram
                    </a>
                  </li>
                ) : null}
              </ul>
            ) : null}
          </Reveal>
        </Container>
      </section>

      {plans && (plans.plans.length > 0 || plans.custom.minPriceInr || plans.custom.note) ? (
        <PhotographerPackages data={plans} photographerSlug={photographer.slug} photographerUserId={photographer.userId} firstName={firstName} />
      ) : null}

      {/* Collections */}
      {collections.length > 0 ? (
        <section aria-labelledby="collections-title" className="bg-stone py-20 md:py-28">
          <Container>
            <h2 id="collections-title" className="display-md">
              Collections <span className="tabular font-sans text-base text-muted">({collections.length})</span>
            </h2>
            <div className="mt-14 grid gap-14 md:grid-cols-2 md:gap-10">
              {collections.map((collection, index) => (
                <Reveal key={collection.id} delay={(index % 2) * 120} className={index % 2 === 1 ? "md:mt-24" : ""}>
                  <CollectionCard
                    collection={collection}
                    aspect={index % 2 === 0 ? "aspect-[4/3]" : "aspect-[4/5]"}
                    sizes="(min-width: 768px) 50vw, 100vw"
                  />
                </Reveal>
              ))}
            </div>
          </Container>
        </section>
      ) : null}

      {/* Featured photographs */}
      {featured.length > 0 ? (
        <section aria-labelledby="portfolio-title" className="py-20 md:py-28">
          <Container size="wide">
            <div className="mb-10 flex items-end justify-between gap-6">
              <div>
                <p className="eyebrow text-bronze">Portfolio</p>
                <h2 id="portfolio-title" className="display-md mt-5">
                  Selected <span className="serif-italic">work</span>{" "}
                  <span className="tabular font-sans text-base text-muted">({featured.length})</span>
                </h2>
              </div>
            </div>
            <GalleryViewer
              photos={featured}
              title={`${photographer.name} — Selected work`}
              // Already on the profile, so no "view more works" link here.
              credit={{ name: photographer.name, userId: photographer.userId ?? null, portrait: photographer.portrait, bookingHref }}
            />
          </Container>
        </section>
      ) : null}

      {/* Booking CTA */}
      <HideForOwner ownerUserId={photographer.userId}>
      <section aria-labelledby="book-title" className="bg-noir text-ivory">
        <Container className="grid gap-10 py-20 md:grid-cols-12 md:items-center md:py-28">
          <div className="md:col-span-8">
            <p className="eyebrow text-bronze-soft">Commission</p>
            <h2 id="book-title" className="display-lg mt-5">
              Work with <span className="serif-italic text-bronze-soft">{firstName}.</span>
            </h2>
            <p className="mt-6 max-w-md text-ivory/60">
              Share your date, location and vision. {firstName} will reply personally with availability and a proposal.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 md:col-span-4 md:justify-end">
            <Button href={bookingHref} variant="inverse" size="lg">
              Request a booking
            </Button>
          </div>
        </Container>
      </section>

      {/* Sticky mobile CTA */}
      <div className="sticky-cta fixed inset-x-0 bottom-0 z-30 border-t border-ink/10 bg-ivory/95 p-3 backdrop-blur md:hidden">
        <Link href={bookingHref} className="flex h-12 items-center justify-center bg-ink text-xs font-semibold uppercase tracking-[0.2em] text-ivory">
          Book {firstName}
        </Link>
      </div>
      </HideForOwner>
    </main>
  );
}
