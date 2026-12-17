import Link from "next/link";
import Button from "@/components/Button";
import CollectionCard from "@/components/CollectionCard";
import Container from "@/components/Container";
import FadeImage from "@/components/FadeImage";
import Icon from "@/components/Icon";
import NewsletterForm from "@/components/NewsletterForm";
import Parallax from "@/components/Parallax";
import PhotographerCard from "@/components/PhotographerCard";
import ProHomeRedirect from "@/components/ProHomeRedirect";
import Reveal from "@/components/Reveal";
import { getAllCollections, getAllPhotographers } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { categoryCovers, editorialPicks, heroImages, poolImage, showcaseCollections } from "@/lib/showcase";
import { CATEGORIES } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Asymmetric layout recipe for the collections grid (12-col on desktop). */
const COLLECTION_LAYOUT = [
  { col: "md:col-span-7", aspect: "aspect-[4/3]", offset: "" },
  { col: "md:col-span-5", aspect: "aspect-[4/5]", offset: "md:mt-40" },
  { col: "md:col-span-4", aspect: "aspect-[3/4]", offset: "" },
  { col: "md:col-span-4", aspect: "aspect-square", offset: "md:mt-24" },
  { col: "md:col-span-4", aspect: "aspect-[3/4]", offset: "md:-mt-12" },
];

export default async function Home() {
  const [photographers, collections] = await Promise.all([getAllPhotographers(), getAllCollections()]);

  const featuredPhotographers = [...photographers].sort((a, b) => Number(!!b.portrait) - Number(!!a.portrait)).slice(0, 3);
  const featuredCollections = [...collections].sort((a, b) => Number(!!b.cover) - Number(!!a.cover)).slice(0, 5);
  const story = showcaseCollections.find((c) => c.id === "aurelius-and-claire") ?? showcaseCollections[0];
  const categoryCounts = Object.fromEntries(
    CATEGORIES.map((category) => [category, collections.filter((c) => c.category === category).length]),
  );

  return (
    <main className="flex-1">
      <ProHomeRedirect />
      {/* ───────────── Hero ───────────── */}
      <section aria-label="Introduction" className="grain relative isolate flex min-h-[min(100svh,1100px)] flex-col overflow-hidden bg-noir text-ivory">
        <div className="absolute inset-y-0 right-0 w-full lg:w-[64%]">
          <Parallax speed={-0.12} className="absolute -inset-y-16 inset-x-0">
            <FadeImage src={heroImages.main} alt="Editorial portrait in low, cinematic light" priority sizes="(min-width: 1024px) 64vw, 100vw" />
          </Parallax>
          <div className="absolute inset-0 bg-gradient-to-r from-noir via-noir/55 to-noir/0 lg:via-noir/20" />
          <div className="absolute inset-0 bg-gradient-to-t from-noir via-transparent to-noir/30" />
        </div>

        {/* Floating photographs */}
        <div className="pointer-events-none absolute bottom-[12%] left-[40%] hidden w-[13vw] max-w-[220px] lg:block">
          <Parallax speed={0.18}>
            <div className="animate-rise relative aspect-[3/4] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.8)]" style={{ ["--rise-delay" as string]: "600ms" }}>
              <FadeImage src={heroImages.secondary} alt="Angular white facade" sizes="220px" />
            </div>
          </Parallax>
        </div>
        <div className="pointer-events-none absolute right-[5%] top-[18%] hidden w-[10vw] max-w-[170px] xl:block">
          <Parallax speed={0.3}>
            <div className="animate-rise relative aspect-[4/5] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.8)]" style={{ ["--rise-delay" as string]: "800ms" }}>
              <FadeImage src={heroImages.tertiary} alt="Black-and-white wedding kiss" sizes="170px" />
            </div>
          </Parallax>
        </div>

        <Container size="wide" className="relative z-10 flex flex-1 flex-col justify-between pb-10 pt-32 md:pb-14 md:pt-40">
          <div className="animate-rise flex items-center gap-4 text-ivory/70">
            <span className="eyebrow">Curated visual stories — 2026</span>
            <span className="h-px w-16 bg-ivory/30" aria-hidden="true" />
            <span className="eyebrow hidden sm:inline">Vol. 06</span>
          </div>

          <div className="mt-16 max-w-5xl">
            <h1 className="display-xl">
              <span className="animate-rise block" style={{ ["--rise-delay" as string]: "100ms" }}>
                Photography,
              </span>
              <span className="animate-rise block pl-[8vw]" style={{ ["--rise-delay" as string]: "220ms" }}>
                <span className="serif-italic text-bronze-soft">thoughtfully</span>
              </span>
              <span className="animate-rise block" style={{ ["--rise-delay" as string]: "340ms" }}>
                curated.
              </span>
            </h1>

            <div className="animate-rise mt-10 grid gap-10 md:grid-cols-[minmax(0,26rem)_auto] md:items-end" style={{ ["--rise-delay" as string]: "480ms" }}>
              <p className="max-w-md text-base leading-relaxed text-ivory/75 md:text-lg">
                Discover exceptional photographers, explore curated visual stories, and experience photography beyond the
                ordinary.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button href="/galleries" variant="inverse" size="lg">
                  Explore Collections
                </Button>
                <Button href="/photographers" variant="outlineLight" size="lg">
                  Discover Photographers
                </Button>
              </div>
            </div>
          </div>

          <div className="mt-16 flex items-end justify-between gap-6">
            <a href="#discover" className="group flex items-center gap-4 text-ivory/70 transition-colors hover:text-ivory">
              <span className="relative block h-14 w-px overflow-hidden bg-ivory/20">
                <span className="scroll-cue absolute inset-0 bg-ivory" />
              </span>
              <span className="eyebrow">Scroll to explore</span>
            </a>
            <Link
              href="/galleries/maison-editorial"
              className="hidden text-right text-xs text-ivory/60 transition-colors hover:text-ivory md:block"
            >
              <span className="eyebrow block text-ivory/40">On the cover</span>
              <span className="serif-italic mt-1 block text-lg text-ivory/85">Maison Editorial — Elena Vance</span>
            </Link>
          </div>
        </Container>
      </section>

      {/* ───────────── Discovery ───────────── */}
      <section id="discover" aria-labelledby="discover-title" className="scroll-mt-20 border-b border-ink/10 py-20 md:py-28">
        <Container>
          <Reveal className="grid gap-10 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-4">
              <p className="eyebrow text-bronze">Discover</p>
              <h2 id="discover-title" className="mt-5 font-display text-4xl font-light leading-[1.05] md:text-5xl">
                Find the eye that sees it <span className="serif-italic">your way.</span>
              </h2>
            </div>
            <form action="/discover" role="search" className="group lg:col-span-8">
              <label htmlFor="home-search" className="sr-only">
                Search photographers, locations, styles, or stories
              </label>
              <div className="flex items-end gap-4 border-b border-ink/40 pb-3 transition-colors focus-within:border-ink">
                <Icon name="search" size={26} className="mb-2 shrink-0 text-muted" />
                <input
                  id="home-search"
                  name="q"
                  type="search"
                  autoComplete="off"
                  placeholder="Search photographers, locations, styles, or stories..."
                  className="min-w-0 flex-1 bg-transparent focus-visible:outline-none py-2 font-display text-2xl font-light outline-none placeholder:text-ink/35 md:text-4xl"
                />
                <button
                  type="submit"
                  className="mb-2 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ink text-ivory transition-transform duration-500 hover:scale-105"
                  aria-label="Search"
                >
                  <Icon name="arrowRight" size={18} />
                </button>
              </div>
            </form>
          </Reveal>
          <Reveal delay={120} className="no-scrollbar -mx-4 mt-10 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0 lg:justify-end">
            {CATEGORIES.map((category) => (
              <Link
                key={category}
                href={`/discover?category=${encodeURIComponent(category)}`}
                className="shrink-0 border border-ink/15 px-5 py-2.5 text-xs uppercase tracking-[0.16em] transition-colors duration-500 hover:border-ink hover:bg-ink hover:text-ivory"
              >
                {category}
              </Link>
            ))}
          </Reveal>
        </Container>
      </section>

      {/* ───────────── Featured photographers ───────────── */}
      <section aria-labelledby="artists-title" className="py-24 md:py-36">
        <Container>
          <div className="grid gap-8 md:grid-cols-12 md:items-end">
            <Reveal className="md:col-span-8">
              <p className="eyebrow text-bronze">The roster</p>
              <h2 id="artists-title" className="display-lg mt-6">
                The artists <br className="hidden md:block" />
                behind the <span className="serif-italic">lens.</span>
              </h2>
            </Reveal>
            <Reveal delay={150} className="md:col-span-4">
              <p className="max-w-sm text-base leading-relaxed text-muted">
                Discover the visionaries capturing extraordinary moments.
              </p>
              <Link href="/photographers" className="eyebrow mt-6 inline-flex items-center gap-3 border-b border-ink pb-1 transition-colors hover:text-bronze">
                View all photographers <Icon name="arrowRight" size={14} />
              </Link>
            </Reveal>
          </div>

          <div className="mt-16 grid gap-16 md:mt-24 md:grid-cols-12 md:gap-x-10">
            {featuredPhotographers[0] ? (
              <Reveal className="md:col-span-6 lg:col-span-5">
                <PhotographerCard photographer={featuredPhotographers[0]} index={0} variant="tall" sizes="(min-width: 1024px) 40vw, 100vw" />
              </Reveal>
            ) : null}
            {featuredPhotographers[1] ? (
              <Reveal delay={120} className="md:col-span-6 md:mt-48 lg:col-span-4">
                <PhotographerCard photographer={featuredPhotographers[1]} index={1} variant="square" sizes="(min-width: 1024px) 32vw, 50vw" />
              </Reveal>
            ) : null}
            {featuredPhotographers[2] ? (
              <Reveal delay={240} className="md:col-span-8 md:col-start-3 lg:col-span-3 lg:col-start-auto lg:mt-20">
                <PhotographerCard photographer={featuredPhotographers[2]} index={2} variant="tall" sizes="(min-width: 1024px) 24vw, 66vw" />
              </Reveal>
            ) : null}
          </div>
        </Container>
      </section>

      {/* ───────────── Collections ───────────── */}
      <section aria-labelledby="stories-title" className="bg-stone py-24 md:py-36">
        <Container>
          <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <Reveal>
              <p className="eyebrow text-bronze">Collections & event galleries</p>
              <h2 id="stories-title" className="display-lg mt-6">
                Stories worth <span className="serif-italic">remembering.</span>
              </h2>
            </Reveal>
            <Reveal delay={150}>
              <Button href="/galleries" variant="outline">
                All collections
              </Button>
            </Reveal>
          </div>

          <div className="mt-16 grid gap-x-10 gap-y-16 md:mt-24 md:grid-cols-12">
            {featuredCollections.map((collection, index) => {
              const layout = COLLECTION_LAYOUT[index % COLLECTION_LAYOUT.length];
              return (
                <Reveal key={collection.id} delay={(index % 3) * 100} className={`${layout.col} ${layout.offset}`}>
                  <CollectionCard
                    collection={collection}
                    aspect={layout.aspect}
                    sizes={index === 0 ? "(min-width: 768px) 58vw, 100vw" : "(min-width: 768px) 40vw, 100vw"}
                  />
                </Reveal>
              );
            })}
          </div>
        </Container>
      </section>

      {/* ───────────── Featured story ───────────── */}
      <section aria-labelledby="story-title" className="relative isolate overflow-hidden bg-noir text-ivory">
        <div className="grid lg:min-h-[92vh] lg:grid-cols-12">
          <div className="relative min-h-[70vh] lg:col-span-7 lg:min-h-0">
            <Parallax speed={-0.08} className="absolute -inset-y-12 inset-x-0">
              <FadeImage src={story.cover ?? poolImage("kissMono", 2000)} alt={story.title} sizes="(min-width: 1024px) 58vw, 100vw" />
            </Parallax>
            <div className="absolute inset-0 bg-gradient-to-t from-noir/70 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:via-transparent lg:to-noir/60" />
          </div>
          <div className="relative flex flex-col justify-center px-4 py-20 sm:px-6 md:px-10 lg:col-span-5 lg:px-16">
            <Reveal>
              <p className="eyebrow text-bronze-soft">Featured story</p>
              <p className="tabular mt-8 text-xs uppercase tracking-[0.18em] text-ivory/50">
                {formatDate(story.date)} · {story.location}
              </p>
              <h2 id="story-title" className="display-lg mt-5">
                {story.title.split(" & ").length === 2 ? (
                  <>
                    {story.title.split(" & ")[0]} <span className="serif-italic text-bronze-soft">&</span> {story.title.split(" & ")[1]}
                  </>
                ) : (
                  story.title
                )}
              </h2>
              <blockquote className="mt-10 border-l border-bronze-soft/60 pl-6">
                <p className="serif-italic text-2xl leading-snug text-ivory/90 md:text-3xl">“{story.description}”</p>
                <footer className="mt-5 text-sm text-ivory/55">
                  Photographed by{" "}
                  <Link href={`/photographers/${story.photographerSlug}`} className="text-ivory underline-offset-4 hover:underline">
                    {story.photographerName}
                  </Link>
                </footer>
              </blockquote>
              <div className="mt-12 flex flex-wrap items-center gap-6">
                <Button href={story.href} variant="inverse" size="lg">
                  View the gallery
                </Button>
                <span className="tabular text-sm text-ivory/50">{story.imageCount} photographs</span>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ───────────── Editorial picks ───────────── */}
      <section aria-labelledby="picks-title" className="overflow-hidden py-24 md:py-36">
        <Container>
          <div className="grid gap-8 md:grid-cols-12 md:items-end">
            <Reveal className="md:col-span-7">
              <p className="eyebrow text-bronze">Editorial picks</p>
              <h2 id="picks-title" className="display-md mt-6">
                Selected by the <span className="serif-italic">PixGallery</span> editors.
              </h2>
            </Reveal>
            <Reveal delay={120} className="md:col-span-5">
              <p className="max-w-sm text-base leading-relaxed text-muted md:ml-auto">
                Standout frames from this season — chosen for light, nerve and the quiet decisions that make an image last.
              </p>
            </Reveal>
          </div>
        </Container>
        <div
          className="no-scrollbar mt-14 flex snap-x snap-mandatory gap-6 overflow-x-auto px-4 pb-4 sm:px-6 md:mt-20 md:gap-8 md:px-10 xl:px-[max(2.5rem,calc((100vw-1320px)/2+2.5rem))]"
          tabIndex={0}
          role="region"
          aria-label="Editorial picks, scroll horizontally"
        >
          {editorialPicks.map((pick, index) => (
            <figure
              key={pick.photo.id}
              className={`group shrink-0 snap-start ${index % 2 === 0 ? "w-[78vw] sm:w-[46vw] lg:w-[30vw]" : "w-[64vw] sm:w-[36vw] lg:w-[22vw] md:mt-20"}`}
            >
              <div className={`relative overflow-hidden bg-stone ${index % 2 === 0 ? "aspect-[4/5]" : "aspect-[3/4]"}`}>
                <FadeImage src={pick.photo.src} alt={pick.photo.alt} sizes="(min-width: 1024px) 30vw, 78vw" imgClassName="img-zoom" />
              </div>
              <figcaption className="mt-4 flex items-baseline justify-between gap-4">
                <span className="serif-italic text-lg">{pick.note}</span>
                <Link href={`/photographers/${pick.creditSlug}`} className="shrink-0 text-xs uppercase tracking-[0.16em] text-muted hover:text-ink">
                  {pick.credit}
                </Link>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* ───────────── Categories ───────────── */}
      <section aria-labelledby="categories-title" className="border-t border-ink/10 py-24 md:py-36">
        <Container>
          <Reveal className="text-center">
            <p className="eyebrow text-bronze">Browse by discipline</p>
            <h2 id="categories-title" className="display-md mx-auto mt-6 max-w-3xl">
              Eight ways of <span className="serif-italic">seeing.</span>
            </h2>
          </Reveal>
          <div className="mt-16 grid grid-cols-2 gap-3 md:mt-20 md:grid-cols-4 md:gap-5">
            {CATEGORIES.map((category, index) => (
              <Reveal key={category} delay={(index % 4) * 80} className={index % 4 === 1 || index % 4 === 3 ? "md:mt-12" : ""}>
                <Link
                  href={`/discover?category=${encodeURIComponent(category)}`}
                  className="group relative block aspect-[3/4] overflow-hidden bg-stone"
                >
                  <FadeImage src={categoryCovers[category]} alt="" sizes="(min-width: 768px) 25vw, 50vw" imgClassName="img-zoom" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent transition-opacity duration-700 group-hover:from-black/80" />
                  <div className="absolute inset-x-0 bottom-0 p-4 text-ivory md:p-6">
                    <p className="tabular text-[0.6875rem] text-ivory/60">
                      {String(index + 1).padStart(2, "0")} · {categoryCounts[category] ?? 0}{" "}
                      {categoryCounts[category] === 1 ? "collection" : "collections"}
                    </p>
                    <h3 className="mt-2 font-display text-3xl leading-none transition-transform duration-700 ease-editorial group-hover:-translate-y-1 md:text-4xl">
                      {category}
                    </h3>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      {/* ───────────── Become a photographer ───────────── */}
      <section aria-labelledby="join-title" className="bg-noir text-ivory">
        <Container size="wide" className="grid gap-14 py-24 md:py-32 lg:grid-cols-12 lg:items-center">
          <Reveal className="lg:col-span-6">
            <p className="eyebrow text-bronze-soft">For photographers</p>
            <h2 id="join-title" className="display-lg mt-6">
              Your vision deserves an <span className="serif-italic text-bronze-soft">audience.</span>
            </h2>
            <p className="mt-8 max-w-md text-base leading-relaxed text-ivory/65">
              Join a community of visual storytellers and showcase your work. Publish galleries directly from Google Drive,
              deliver to clients privately, and receive booking enquiries in one place.
            </p>
            <ul className="mt-10 grid max-w-md gap-4 text-sm text-ivory/75">
              {["Sync galleries straight from Google Drive", "Private, shareable client delivery", "Booking requests sent to your inbox"].map(
                (item) => (
                  <li key={item} className="flex items-center gap-3 border-b border-ivory/10 pb-4">
                    <Icon name="check" size={16} className="text-bronze-soft" />
                    {item}
                  </li>
                ),
              )}
            </ul>
            <div className="mt-12">
              <Button href="/auth/register?role=photographer" variant="inverse" size="lg">
                Join PixGallery
              </Button>
            </div>
          </Reveal>
          <div className="relative lg:col-span-6">
            <Reveal delay={150} className="relative ml-auto aspect-[4/5] w-[78%] overflow-hidden">
              <FadeImage src={poolImage("filmCamera", 1400)} alt="Vintage film camera beside instant prints" sizes="(min-width: 1024px) 38vw, 78vw" />
            </Reveal>
            <Reveal delay={300} className="absolute -bottom-10 left-0 aspect-[3/4] w-[42%] overflow-hidden border-8 border-noir">
              <FadeImage src={poolImage("camera", 900)} alt="Camera body and lenses" sizes="(min-width: 1024px) 20vw, 42vw" />
            </Reveal>
          </div>
        </Container>
      </section>

      {/* ───────────── Newsletter ───────────── */}
      <section aria-labelledby="newsletter-title" className="py-24 md:py-32">
        <Container size="narrow" className="text-center">
          <Reveal>
            <p className="eyebrow text-bronze">The letter</p>
            <h2 id="newsletter-title" className="display-lg mt-6">
              Stay <span className="serif-italic">inspired.</span>
            </h2>
            <p className="mx-auto mt-6 max-w-md text-base text-muted">
              New collections, photographer features and notes on the craft — delivered quietly to your inbox.
            </p>
          </Reveal>
          <Reveal delay={120} className="mx-auto mt-12 max-w-2xl text-left">
            <NewsletterForm />
          </Reveal>
        </Container>
      </section>
    </main>
  );
}
