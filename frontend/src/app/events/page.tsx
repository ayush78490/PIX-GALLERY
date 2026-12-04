import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/Container";
import FadeImage from "@/components/FadeImage";
import Icon from "@/components/Icon";
import MyEvents from "@/components/MyEvents";
import Reveal from "@/components/Reveal";
import { getAllCollections } from "@/lib/api";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Events",
  description: "Galas, weddings, shows and celebrations documented by PixGallery photographers.",
};

export default async function EventsPage() {
  const collections = (await getAllCollections())
    .filter((c) => c.date)
    .sort((a, b) => new Date(b.date ?? 0).getTime() - new Date(a.date ?? 0).getTime());

  const byYear = collections.reduce<Record<string, typeof collections>>((groups, item) => {
    const year = String(new Date(item.date ?? 0).getFullYear());
    (groups[year] ??= []).push(item);
    return groups;
  }, {});
  const years = Object.keys(byYear).sort((a, b) => Number(b) - Number(a));

  return (
    <main className="flex-1 pb-28">
      <Container className="pt-16 md:pt-24">
        <header className="grid gap-10 border-b border-ink/10 pb-14 md:grid-cols-12 md:items-end md:pb-20">
          <div className="md:col-span-8">
            <p className="eyebrow text-bronze">Events</p>
            <h1 className="display-xl mt-6">
              The <span className="serif-italic">calendar</span> of moments.
            </h1>
          </div>
          <p className="text-base leading-relaxed text-muted md:col-span-4">
            Galas, weddings, shows and celebrations — each one documented in full and delivered as a private or public gallery.
          </p>
        </header>

        <div className="mt-16">
          <MyEvents />
        </div>

        {years.map((year) => (
          <section key={year} aria-labelledby={`year-${year}`} className="grid gap-8 pb-16 md:grid-cols-12">
            <h2 id={`year-${year}`} className="tabular font-display text-6xl font-light text-ink/25 md:col-span-2 md:text-7xl">
              {year}
            </h2>
            <ul className="divide-y divide-ink/10 border-t border-ink/10 md:col-span-10">
              {byYear[year].map((item, index) => (
                <li key={item.id}>
                  <Reveal delay={index * 60}>
                    <Link href={item.href} className="group grid grid-cols-[5rem_1fr_auto] items-center gap-5 py-6 md:grid-cols-[6rem_minmax(0,2fr)_minmax(0,1fr)_auto] md:gap-8">
                      <span className="relative block aspect-square overflow-hidden bg-stone">
                        {item.cover ? <FadeImage src={item.cover} alt="" sizes="96px" imgClassName="img-zoom" /> : null}
                      </span>
                      <span className="min-w-0">
                        <span className="eyebrow block text-muted">
                          {formatDate(item.date, "short")} · {item.category}
                        </span>
                        <span className="mt-2 block font-display text-2xl leading-tight transition-colors group-hover:text-bronze md:text-3xl">
                          {item.title}
                        </span>
                        <span className="mt-1 block text-sm text-muted md:hidden">{item.location}</span>
                      </span>
                      <span className="hidden text-sm text-muted md:block">
                        {item.location}
                        <span className="mt-1 block serif-italic text-base text-ink/70">{item.photographerName}</span>
                      </span>
                      <Icon name="arrowUpRight" size={20} className="text-muted transition-all duration-500 group-hover:rotate-45 group-hover:text-ink" />
                    </Link>
                  </Reveal>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Container>
    </main>
  );
}
