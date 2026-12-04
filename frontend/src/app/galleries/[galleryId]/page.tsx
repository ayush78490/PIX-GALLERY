import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CollectionDetail from "@/components/CollectionDetail";
import { findCollection, findPhotographer, getAllCollections } from "@/lib/api";

export const dynamic = "force-dynamic";

type GalleryPageProps = {
  params: Promise<{ galleryId: string }>;
};

export async function generateMetadata({ params }: GalleryPageProps): Promise<Metadata> {
  const { galleryId } = await params;
  const collection = await findCollection(galleryId);
  return collection
    ? { title: collection.title, description: collection.description || `A gallery by ${collection.photographerName}.` }
    : { title: "Gallery not found" };
}

export default async function GalleryPage({ params }: GalleryPageProps) {
  const { galleryId } = await params;
  const collection = await findCollection(galleryId);

  if (!collection) {
    notFound();
  }

  const [photographer, all] = await Promise.all([
    findPhotographer(collection.photographerUserId ?? collection.photographerSlug),
    getAllCollections(),
  ]);

  const related = [
    ...all.filter((c) => c.id !== collection.id && c.photographerSlug === collection.photographerSlug),
    ...all.filter((c) => c.id !== collection.id && c.photographerSlug !== collection.photographerSlug && c.category === collection.category),
    ...all.filter((c) => c.id !== collection.id),
  ].filter((c, index, list) => list.findIndex((x) => x.id === c.id) === index);

  return <CollectionDetail collection={collection} photographer={photographer} related={related} />;
}
