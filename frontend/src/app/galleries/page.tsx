import type { Metadata } from "next";
import Button from "@/components/Button";
import CollectionsBrowser from "@/components/CollectionsBrowser";
import Container from "@/components/Container";
import { getAllCollections } from "@/lib/api";
import { CATEGORIES, type Category } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Collections",
  description: "Curated collections and event galleries from PixGallery photographers.",
};

type GalleriesPageProps = {
  searchParams: Promise<{ category?: string | string[] }>;
};

export default async function GalleriesPage({ searchParams }: GalleriesPageProps) {
  const [{ category }, collections] = await Promise.all([searchParams, getAllCollections()]);
  const requested = Array.isArray(category) ? category[0] : category;
  const initialCategory = CATEGORIES.find((c) => c === requested) ?? null;
  const totalImages = collections.reduce((sum, c) => sum + c.imageCount, 0);

  return (
    <main className="flex-1 pb-28">
      <Container className="pt-16 md:pt-24">
        <header className="grid gap-10 border-b border-ink/10 pb-14 md:grid-cols-12 md:items-end md:pb-20">
          <div className="md:col-span-8">
            <p className="eyebrow text-bronze">Collections & event galleries</p>
            <h1 className="display-xl mt-6">
              Stories worth <span className="serif-italic">remembering.</span>
            </h1>
          </div>
          <div className="md:col-span-4">
            <p className="text-base leading-relaxed text-muted">
              Weddings, galas, runways and quiet studies — each gallery delivered in full resolution, straight from the
              photographer&apos;s Google Drive.
            </p>
            <p className="tabular mt-6 text-xs uppercase tracking-[0.18em] text-muted">
              {collections.length} collections · {totalImages.toLocaleString("en-GB")} photographs
            </p>
          </div>
        </header>

        <div className="mt-10">
          <CollectionsBrowser collections={collections} initialCategory={initialCategory as Category | null} />
        </div>

        <aside className="mt-28 flex flex-col items-start justify-between gap-8 border-t border-ink/10 pt-12 md:flex-row md:items-center">
          <p className="max-w-xl font-display text-3xl leading-tight">
            Photographer? Publish a gallery from your <span className="serif-italic">Google Drive</span> in minutes.
          </p>
          <Button href="/events/new" variant="outline">
            Create a gallery
          </Button>
        </aside>
      </Container>
    </main>
  );
}
