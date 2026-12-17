import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Button from "@/components/Button";
import Container from "@/components/Container";
import EventOwnerPanel from "@/components/EventOwnerPanel";
import FadeImage from "@/components/FadeImage";
import StatCard from "@/components/StatCard";
import { eventToCollection, withDrivePhotos, fetchEvent } from "@/lib/api";
import { formatDate, toSlug } from "@/lib/format";
import { showcaseCollections } from "@/lib/showcase";

export const dynamic = "force-dynamic";

type EventPageProps = {
  params: Promise<{ eventId: string }>;
};

export async function generateMetadata({ params }: EventPageProps): Promise<Metadata> {
  const { eventId } = await params;
  const event = await fetchEvent(eventId);
  return { title: event?.title ?? "Event" };
}

export default async function EventPage({ params }: EventPageProps) {
  const { eventId } = await params;
  const event = await fetchEvent(eventId);

  if (!event) {
    const decoded = decodeURIComponent(eventId);
    const showcase = showcaseCollections.find((c) => c.id === decoded || c.id === toSlug(decoded));
    if (showcase) {
      redirect(showcase.href);
    }
    notFound();
  }

  const collection = await withDrivePhotos(eventToCollection(event, event.gallery));
  const ownerName = event.owner?.name ?? "PixGallery photographer";

  return (
    <main className="flex-1 pb-28">
      <Container className="pt-16 md:pt-24">
        <Link href="/events" className="eyebrow text-muted hover:text-ink">
          ← All events
        </Link>
        <header className="mt-8 grid gap-10 md:grid-cols-12 md:items-end">
          <div className="md:col-span-8">
            <p className="eyebrow text-bronze">
              {formatDate(event.eventDate) || "Date to be confirmed"}
              {event.location ? ` · ${event.location}` : ""}
            </p>
            <h1 className="display-lg mt-6">{event.title}</h1>
            <p className="mt-6 text-muted">
              By{" "}
              <Link href={`/photographers/${toSlug(ownerName)}`} className="serif-italic text-lg text-ink hover:text-bronze">
                {ownerName}
              </Link>
            </p>
          </div>
          <div className="flex flex-wrap gap-3 md:col-span-4 md:justify-end">
            <Button href={collection.href}>View gallery</Button>
            <Button href={`/bookings?photographer=${encodeURIComponent(toSlug(ownerName))}`} variant="outline">
              Book {ownerName.split(" ")[0]}
            </Button>
          </div>
        </header>

        {collection.cover ? (
          <Link href={collection.href} className="group relative mt-14 block aspect-[16/9] overflow-hidden bg-stone md:aspect-[21/9]">
            <FadeImage src={collection.cover} alt={event.title} sizes="100vw" priority imgClassName="img-zoom" />
          </Link>
        ) : null}

        <section aria-label="Event at a glance" className="mt-14 grid grid-cols-2 gap-8 md:grid-cols-4">
          <StatCard label="Photographs" value={String(collection.imageCount)} />
          <StatCard label="Albums" value={String(event.albums?.length ?? 0)} />
          <StatCard label="Bookings" value={String(event.bookings?.length ?? 0)} />
          <StatCard label="Visibility" value={(event.visibility ?? "private").replace(/^\w/, (c) => c.toUpperCase())} />
        </section>

        <div className="mt-16 grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <h2 className="font-display text-3xl">About the event</h2>
            <p className="mt-6 text-base leading-relaxed text-ink/80">
              {event.description || "No description has been added for this event yet."}
            </p>
            {event.albums && event.albums.length > 0 ? (
              <ul className="mt-10 divide-y divide-ink/10 border-y border-ink/10">
                {event.albums.map((album) => (
                  <li key={album.id} className="flex items-center justify-between py-4 text-sm">
                    <span>{album.title}</span>
                    <span className="tabular text-muted">{album.photos?.length ?? 0} photos</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <div className="lg:col-span-6">
            <EventOwnerPanel
              eventId={event.id}
              ownerUserId={event.ownerUserId}
              visibility={event.visibility ?? "private"}
              driveFolderId={event.driveFolderId ?? event.gallery?.driveFolderId}
              coverDriveFileId={event.coverDriveFileId ?? null}
              galleryPath={collection.href}
            />
          </div>
        </div>
      </Container>
    </main>
  );
}
