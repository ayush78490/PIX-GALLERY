import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import CollectionDetail from "@/components/CollectionDetail";
import { eventToCollection, fetchEvent, findPhotographer } from "@/lib/api";
import { showcaseCollections } from "@/lib/showcase";

export const dynamic = "force-dynamic";

type EventGalleryPageProps = {
  params: Promise<{ eventId: string }>;
};

export async function generateMetadata({ params }: EventGalleryPageProps): Promise<Metadata> {
  const { eventId } = await params;
  const event = await fetchEvent(eventId);
  return { title: event ? `${event.title} — Gallery` : "Gallery" };
}

export default async function EventGalleryPage({ params }: EventGalleryPageProps) {
  const { eventId } = await params;
  const event = await fetchEvent(eventId);

  if (!event) {
    // Showcase events live under /galleries.
    if (showcaseCollections.some((c) => c.id === eventId)) {
      redirect(`/galleries/${eventId}`);
    }
    notFound();
  }

  const collection = eventToCollection(event, event.gallery);
  const photographer = await findPhotographer(event.ownerUserId);

  return <CollectionDetail collection={collection} photographer={photographer} related={[]} />;
}
