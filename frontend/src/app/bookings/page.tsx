import type { Metadata } from "next";
import BookingFlow from "@/components/BookingFlow";
import Container from "@/components/Container";
import FadeImage from "@/components/FadeImage";
import { getMemberPhotographers } from "@/lib/api";
import { toSlug } from "@/lib/format";
import { poolImage, showcasePhotographers } from "@/lib/showcase";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Book a photographer",
  description: "Request a booking with a PixGallery photographer.",
};

type BookingsPageProps = {
  searchParams: Promise<{ photographer?: string | string[]; plan?: string | string[] }>;
};

export default async function BookingsPage({ searchParams }: BookingsPageProps) {
  const [{ photographer, plan }, members] = await Promise.all([searchParams, getMemberPhotographers()]);
  const requested = toSlug(decodeURIComponent((Array.isArray(photographer) ? photographer[0] : photographer) ?? ""));
  const bookable = members.filter((m) => m.userId);
  const showcaseRequest =
    requested && !bookable.some((m) => m.slug === requested) ? (showcasePhotographers.find((p) => p.slug === requested) ?? null) : null;

  return (
    <main className="flex-1">
      <section className="grid lg:min-h-[calc(100svh-76px)] lg:grid-cols-12">
        <div className="relative hidden bg-noir lg:col-span-4 lg:block">
          <div className="sticky top-16 h-[calc(100svh-4rem)] overflow-hidden">
            <FadeImage src={poolImage("rings", 1400)} alt="" sizes="33vw" />
            <div className="absolute inset-0 bg-gradient-to-t from-noir/85 via-noir/10 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-10 text-ivory">
              <p className="eyebrow text-ivory/60">Commission</p>
              <p className="mt-4 font-display text-4xl font-light leading-tight">
                Booking a photographer should feel as <span className="serif-italic text-bronze-soft">considered</span> as the work.
              </p>
            </div>
          </div>
        </div>
        <Container className="py-16 md:py-24 lg:col-span-8 lg:px-16">
          <header className="mb-14">
            <p className="eyebrow text-bronze">Booking enquiry</p>
            <h1 className="display-lg mt-6">
              Secure your <span className="serif-italic">date.</span>
            </h1>
            <p className="mt-6 max-w-lg text-muted">
              Five short steps. Pick a package or propose your own budget in rupees. Your request goes straight to the
              photographer, who will reply personally with availability.
            </p>
          </header>
          <BookingFlow
            photographers={bookable}
            initialSlug={requested || null}
            showcaseRequest={showcaseRequest}
            initialPlan={(Array.isArray(plan) ? plan[0] : plan) ?? null}
          />
        </Container>
      </section>
    </main>
  );
}
