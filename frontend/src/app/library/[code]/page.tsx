import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Container from "@/components/Container";
import FadeImage from "@/components/FadeImage";
import { OrgLogo } from "@/components/OrganizationCard";
import LibraryGallery, { type LibrarySection } from "@/components/planner/LibraryGallery";
import { fetchDriveListing, photosFromDrive } from "@/lib/api";
import { backendUrl } from "@/lib/auth-client";
import { formatEventDates, type LibraryData } from "@/lib/event-planning";

export const dynamic = "force-dynamic";

type LibraryPageProps = { params: Promise<{ code: string }> };

async function fetchLibrary(code: string): Promise<LibraryData | null> {
  try {
    const response = await fetch(`${backendUrl}/api/library/${encodeURIComponent(code)}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { data?: LibraryData };
    return payload.data ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: LibraryPageProps): Promise<Metadata> {
  const { code } = await params;
  const library = await fetchLibrary(code);
  return {
    title: library ? `${library.title} — Photo library` : "Photo library",
    // Shared by private link: keep it out of search engines.
    robots: { index: false, follow: false },
  };
}

/**
 * The client's photo library for a planner's event: every crew member's
 * Drive folder, loaded live and shown together, credited per photographer.
 */
export default async function LibraryPage({ params }: LibraryPageProps) {
  const { code } = await params;
  const library = await fetchLibrary(code);
  if (!library) notFound();

  const loaded = await Promise.all(
    library.contributors.map(async (person) => {
      const listing = await fetchDriveListing(person.driveFolderId);
      return { person, listing };
    }),
  );

  const seen = new Set<string>();
  const sections: LibrarySection[] = loaded
    .map(({ person, listing }) => ({
      id: person.id,
      role: person.role,
      credit: {
        name: person.name,
        userId: person.userId,
        portrait: person.image,
        profileHref: person.userId ? `/photographers/${encodeURIComponent(person.userId)}` : null,
      },
      // The same folder pasted twice shouldn't show its photos twice.
      photos: listing
        ? photosFromDrive(listing, library.title).filter((photo) => (seen.has(photo.id) ? false : (seen.add(photo.id), true)))
        : [],
    }))
    .map((section) => ({ ...section, photos: section.photos.map((photo) => ({ ...photo, credit: section.credit })) }))
    .filter((section) => section.photos.length > 0);

  const unavailable = loaded.filter(({ listing }) => !listing).length;
  const total = sections.reduce((sum, s) => sum + s.photos.length, 0);
  const cover = sections[0]?.photos[0]?.full ?? null;
  const people = sections.length;

  return (
    <main className="flex-1">
      <section aria-label={library.title} className="grain relative isolate flex min-h-[min(70svh,760px)] flex-col justify-end overflow-hidden bg-noir text-ivory">
        {cover ? <FadeImage src={cover} alt="" priority sizes="100vw" className="absolute inset-0 -z-10" /> : null}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-noir via-noir/50 to-noir/30" />
        <Container size="wide" className="pb-14 pt-40 md:pb-20">
          <p className="animate-rise eyebrow inline-flex items-center gap-3 text-ivory/75">
            <OrgLogo name={library.organization.name} logo={library.organization.logo} className="h-7 w-7 text-xs" />
            {library.organization.name} presents
          </p>
          <h1 className="animate-rise display-xl mt-8 max-w-6xl" style={{ ["--rise-delay" as string]: "120ms" }}>
            {library.title}
          </h1>
          <p className="animate-rise mt-8 flex flex-wrap gap-x-6 gap-y-2 text-ivory/75" style={{ ["--rise-delay" as string]: "240ms" }}>
            <span>{formatEventDates(library.eventDate, library.endDate)}</span>
            {library.location ? <span>{library.location}</span> : null}
            {total ? (
              <span className="tabular">
                {total} photo{total === 1 ? "" : "s"} · {people} photographer{people === 1 ? "" : "s"}
              </span>
            ) : null}
          </p>
        </Container>
      </section>

      <section aria-label="Photographs" className="py-10 md:py-14">
        <Container size="wide">
          {library.clientName ? (
            <p className="serif-italic mb-10 text-2xl text-ink/85">Prepared for {library.clientName}.</p>
          ) : null}
          {sections.length ? (
            <LibraryGallery title={library.title} sections={sections} />
          ) : (
            <div className="mx-auto max-w-xl border border-dashed border-ink/20 px-6 py-16 text-center">
              <p className="font-display text-3xl">Photos are on their way.</p>
              <p className="mt-3 text-sm text-muted">
                The photographers haven&apos;t delivered yet. This page fills in automatically as they do; check back soon.
              </p>
            </div>
          )}
          {unavailable ? (
            <p role="status" className="mt-10 text-center text-xs text-muted">
              Some photos couldn&apos;t be loaded from Google Drive right now. Refresh the page in a minute.
            </p>
          ) : null}
        </Container>
      </section>
    </main>
  );
}
