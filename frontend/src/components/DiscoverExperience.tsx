"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import CollectionCard from "@/components/CollectionCard";
import Icon from "@/components/Icon";
import Loader from "@/components/Loader";
import PhotographerCard from "@/components/PhotographerCard";
import {
  SEARCH_SUGGESTIONS,
  clearRecentSearches,
  pushRecentSearch,
  searchIndex,
  useRecentSearches,
  useSearchIndex,
} from "@/lib/search";
import { CATEGORIES, type Category } from "@/lib/types";

export default function DiscoverExperience() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const urlQuery = params.get("q") ?? "";
  const urlCategory = CATEGORIES.find((c) => c === params.get("category")) ?? null;

  const [query, setQuery] = useState(urlQuery);
  const [syncedUrlQuery, setSyncedUrlQuery] = useState(urlQuery);
  const recents = useRecentSearches();
  const { index, loading } = useSearchIndex();

  // Follow external URL changes (back/forward, header search) without an effect.
  if (urlQuery !== syncedUrlQuery) {
    setSyncedUrlQuery(urlQuery);
    setQuery(urlQuery);
  }

  // Keep the URL in sync with typing (debounced) so results are shareable.
  useEffect(() => {
    if (query === urlQuery || (!query.trim() && !urlQuery)) return;
    const id = window.setTimeout(() => {
      const next = new URLSearchParams(params.toString());
      // Keep the raw value (not trimmed) so the URL→state sync never rewrites what the user is typing.
      if (query.trim()) next.set("q", query);
      else next.delete("q");
      router.replace(`${pathname}${next.toString() ? `?${next}` : ""}`, { scroll: false });
    }, 300);
    return () => window.clearTimeout(id);
  }, [params, pathname, query, router, urlQuery]);

  function setCategory(category: Category | null) {
    const next = new URLSearchParams(params.toString());
    if (category) next.set("category", category);
    else next.delete("category");
    router.replace(`${pathname}${next.toString() ? `?${next}` : ""}`, { scroll: false });
  }

  function runSearch(term: string) {
    setQuery(term);
    pushRecentSearch(term);
    const next = new URLSearchParams(params.toString());
    if (term.trim()) next.set("q", term.trim());
    router.replace(`${pathname}?${next}`, { scroll: false });
  }

  const results = useMemo(() => searchIndex(index, query, urlCategory), [index, query, urlCategory]);
  const hasFilter = Boolean(query.trim() || urlCategory);
  const total = results.photographers.length + results.collections.length;

  return (
    <div>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          runSearch(query);
        }}
        className="flex items-end gap-4 border-b border-ink/70 pb-4 focus-within:border-ink"
      >
        <Icon name="search" size={30} className="mb-2 shrink-0 text-muted" />
        <label htmlFor="discover-search" className="sr-only">
          Search photographers, locations, styles, or stories
        </label>
        <input
          id="discover-search"
          type="search"
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search photographers, locations, styles, or stories..."
          className="min-w-0 flex-1 bg-transparent focus-visible:outline-none font-display text-3xl font-light outline-none placeholder:text-ink/30 md:text-6xl"
        />
        {query ? (
          <button type="button" onClick={() => runSearch("")} className="mb-3 text-muted hover:text-ink" aria-label="Clear search">
            <Icon name="close" size={20} />
          </button>
        ) : null}
      </form>

      <div className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filter by discipline">
        <button
          type="button"
          onClick={() => setCategory(null)}
          aria-pressed={urlCategory === null}
          className={`shrink-0 border px-4 py-2 text-xs uppercase tracking-[0.16em] transition-colors duration-500 ${
            urlCategory === null ? "border-ink bg-ink text-ivory" : "border-ink/15 hover:border-ink"
          }`}
        >
          Everything
        </button>
        {CATEGORIES.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setCategory(urlCategory === category ? null : category)}
            aria-pressed={urlCategory === category}
            className={`shrink-0 border px-4 py-2 text-xs uppercase tracking-[0.16em] transition-colors duration-500 ${
              urlCategory === category ? "border-ink bg-ink text-ivory" : "border-ink/15 hover:border-ink"
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      {!hasFilter ? (
        <div className="mt-14 grid gap-12 border-b border-ink/10 pb-16 md:grid-cols-2">
          <div>
            <p className="eyebrow text-muted">Popular searches</p>
            <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-3">
              {SEARCH_SUGGESTIONS.map((term) => (
                <li key={term}>
                  <button type="button" onClick={() => runSearch(term)} className="serif-italic text-2xl hover:text-bronze">
                    {term}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {recents.length > 0 ? (
            <div>
              <div className="flex items-center justify-between">
                <p className="eyebrow text-muted">Recent searches</p>
                <button
                  type="button"
                  onClick={clearRecentSearches}
                  className="text-xs text-muted underline-offset-4 hover:text-ink hover:underline"
                >
                  Clear
                </button>
              </div>
              <ul className="mt-5 flex flex-wrap gap-2">
                {recents.map((term) => (
                  <li key={term}>
                    <button
                      type="button"
                      onClick={() => runSearch(term)}
                      className="flex items-center gap-2 border border-ink/15 px-3 py-1.5 text-sm hover:border-ink"
                    >
                      <Icon name="clock" size={14} className="text-muted" /> {term}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="tabular mt-10 text-sm text-muted" aria-live="polite">
          {total} {total === 1 ? "result" : "results"}
          {query.trim() ? (
            <>
              {" "}
              for <span className="serif-italic text-lg text-ink">“{query.trim()}”</span>
            </>
          ) : null}
          {urlCategory ? <> in {urlCategory}</> : null}
          {loading ? <span className="ml-3 text-xs">· loading member results…</span> : null}
        </p>
      )}

      {/* Photographers */}
      <section aria-labelledby="discover-photographers" className="mt-16">
        <div className="flex items-end justify-between gap-6">
          <h2 id="discover-photographers" className="display-md">
            {hasFilter ? "Photographers" : <>Trending <span className="serif-italic">photographers</span></>}
          </h2>
          <Link href="/photographers" className="eyebrow hidden items-center gap-2 border-b border-ink pb-1 hover:text-bronze sm:inline-flex">
            Full roster <Icon name="arrowRight" size={14} />
          </Link>
        </div>
        {loading && results.photographers.length === 0 ? (
          <Loader label="Loading photographers" className="mt-10" />
        ) : results.photographers.length > 0 ? (
          <div className="mt-10 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-4">
            {results.photographers.slice(0, hasFilter ? 12 : 4).map((photographer, i) => (
              <div key={photographer.id} className={i % 2 === 1 ? "lg:mt-12" : ""}>
                <PhotographerCard photographer={photographer} variant="tall" showBio={false} sizes="(min-width: 1024px) 25vw, 50vw" />
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-8 text-muted">No photographers match — try a broader term or another discipline.</p>
        )}
      </section>

      {/* Collections */}
      <section aria-labelledby="discover-collections" className="mt-24 border-t border-ink/10 pt-16">
        <h2 id="discover-collections" className="display-md">
          {hasFilter ? "Collections" : <>Popular <span className="serif-italic">collections</span></>}
        </h2>
        {results.collections.length > 0 ? (
          <div className="mt-10 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
            {results.collections.map((collection, i) => (
              <div key={collection.id} className={i % 3 === 1 ? "lg:mt-16" : ""}>
                <CollectionCard
                  collection={collection}
                  aspect={i % 3 === 1 ? "aspect-[3/4]" : "aspect-[4/5]"}
                  sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-8">
            <p className="text-muted">No collections match.</p>
            <button type="button" onClick={() => router.replace(pathname)} className="mt-4 text-sm underline underline-offset-4">
              Reset search
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
