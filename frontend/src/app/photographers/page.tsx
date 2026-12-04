import type { Metadata } from "next";
import Button from "@/components/Button";
import Container from "@/components/Container";
import PhotographersBrowser from "@/components/PhotographersBrowser";
import { getAllPhotographers } from "@/lib/api";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Photographers",
  description: "Discover the visionaries capturing extraordinary moments.",
};

export default async function PhotographersPage() {
  const photographers = await getAllPhotographers();

  return (
    <main className="flex-1 pb-28">
      <Container className="pt-16 md:pt-24">
        <header className="grid gap-10 border-b border-ink/10 pb-14 md:grid-cols-12 md:items-end md:pb-20">
          <div className="md:col-span-8">
            <p className="eyebrow text-bronze">The roster</p>
            <h1 className="display-xl mt-6">
              The artists behind the <span className="serif-italic">lens.</span>
            </h1>
          </div>
          <div className="md:col-span-4">
            <p className="text-base leading-relaxed text-muted">
              Discover the visionaries capturing extraordinary moments — then book them directly for your own.
            </p>
            <p className="tabular mt-6 text-xs uppercase tracking-[0.18em] text-muted">{photographers.length} photographers</p>
          </div>
        </header>

        <div className="mt-10">
          <PhotographersBrowser photographers={photographers} />
        </div>

        <aside className="mt-28 grid gap-8 bg-noir p-8 text-ivory md:grid-cols-12 md:items-center md:p-14">
          <h2 className="font-display text-4xl font-light leading-tight md:col-span-8 md:text-5xl">
            Your vision deserves an <span className="serif-italic text-bronze-soft">audience.</span>
          </h2>
          <div className="md:col-span-4 md:text-right">
            <Button href="/auth/register?role=photographer" variant="inverse">
              Join PixGallery
            </Button>
          </div>
        </aside>
      </Container>
    </main>
  );
}
