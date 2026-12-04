import type { Metadata } from "next";
import { Suspense } from "react";
import Container from "@/components/Container";
import DiscoverExperience from "@/components/DiscoverExperience";

export const metadata: Metadata = {
  title: "Discover",
  description: "Search photographers, locations, styles and stories on PixGallery.",
};

function DiscoverFallback() {
  return (
    <div aria-hidden="true">
      <div className="skeleton h-20 w-full" />
      <div className="mt-6 flex gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="skeleton h-9 w-24" />
        ))}
      </div>
    </div>
  );
}

export default function DiscoverPage() {
  return (
    <main className="flex-1 pb-28">
      <Container className="pt-16 md:pt-24">
        <header className="mb-12 md:mb-16">
          <p className="eyebrow text-bronze">Discover</p>
          <h1 className="display-lg mt-6 max-w-4xl">
            Every frame tells a <span className="serif-italic">story.</span>
          </h1>
        </header>
        <Suspense fallback={<DiscoverFallback />}>
          <DiscoverExperience />
        </Suspense>
      </Container>
    </main>
  );
}
