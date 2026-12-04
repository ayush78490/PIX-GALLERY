"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import FadeImage from "@/components/FadeImage";
import Icon from "@/components/Icon";
import {
  SEARCH_SUGGESTIONS,
  clearRecentSearches,
  pushRecentSearch,
  searchIndex,
  useRecentSearches,
  useSearchIndex,
} from "@/lib/search";
import { CATEGORIES } from "@/lib/types";

type SearchOverlayProps = {
  open: boolean;
  onClose: () => void;
};

export default function SearchOverlay({ open, onClose }: SearchOverlayProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const recents = useRecentSearches();
  const { index } = useSearchIndex(open);

  useEffect(() => {
    if (!open) {
      return;
    }
    const id = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(id);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  const results = useMemo(() => (query.trim() ? searchIndex(index, query) : null), [index, query]);

  function go(term: string) {
    const value = term.trim();
    if (value) {
      pushRecentSearch(value);
    }
    onClose();
    setQuery("");
    router.push(value ? `/discover?q=${encodeURIComponent(value)}` : "/discover");
  }

  if (!open) {
    return null;
  }

  const trending = index.photographers.slice(0, 4);
  const popular = index.collections.slice(0, 3);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search PixGallery"
      className="animate-fade fixed inset-0 z-[70] overflow-y-auto bg-ivory text-ink"
    >
      <div className="mx-auto w-full max-w-[1320px] px-4 pb-20 pt-6 sm:px-6 md:px-10">
        <div className="flex items-center justify-between">
          <p className="eyebrow text-bronze">Discover</p>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-ink/15 transition hover:bg-ink hover:text-ivory"
            aria-label="Close search"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <form
          role="search"
          className="mt-10 flex items-end gap-4 border-b border-ink/80 pb-4 md:mt-16"
          onSubmit={(event) => {
            event.preventDefault();
            go(query);
          }}
        >
          <Icon name="search" size={28} className="mb-2 shrink-0 text-muted" />
          <label htmlFor="global-search" className="sr-only">
            Search photographers, locations, styles, or stories
          </label>
          <input
            ref={inputRef}
            id="global-search"
            type="search"
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search photographers, locations, styles, or stories..."
            className="min-w-0 flex-1 bg-transparent focus-visible:outline-none font-display text-3xl font-light outline-none placeholder:text-ink/30 md:text-6xl"
          />
          <button type="submit" className="eyebrow mb-2 hidden shrink-0 transition-colors hover:text-bronze sm:block">
            Search
          </button>
        </form>

        <div className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          {CATEGORIES.map((category) => (
            <Link
              key={category}
              href={`/discover?category=${encodeURIComponent(category)}`}
              onClick={onClose}
              className="shrink-0 border border-ink/15 px-4 py-2 text-xs uppercase tracking-[0.16em] transition hover:border-ink hover:bg-ink hover:text-ivory"
            >
              {category}
            </Link>
          ))}
        </div>

        {results ? (
          <div className="mt-14 grid gap-14 lg:grid-cols-2" aria-live="polite">
            <div>
              <p className="eyebrow text-muted">Photographers · {results.photographers.length}</p>
              <ul className="mt-5 divide-y divide-ink/10 border-y border-ink/10">
                {results.photographers.slice(0, 5).map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/photographers/${p.slug}`}
                      onClick={() => {
                        pushRecentSearch(query);
                        onClose();
                      }}
                      className="group flex items-center gap-4 py-4"
                    >
                      <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full bg-stone">
                        {p.portrait ? <FadeImage src={p.portrait} alt="" sizes="56px" /> : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-display text-2xl leading-tight group-hover:text-bronze">{p.name}</span>
                        <span className="block truncate text-sm text-muted">
                          {p.specialty}
                          {p.location ? ` · ${p.location}` : ""}
                        </span>
                      </span>
                      <Icon name="arrowRight" size={18} className="text-muted transition group-hover:translate-x-1 group-hover:text-ink" />
                    </Link>
                  </li>
                ))}
                {results.photographers.length === 0 ? <li className="py-4 text-sm text-muted">No photographers match.</li> : null}
              </ul>
            </div>
            <div>
              <p className="eyebrow text-muted">Collections · {results.collections.length}</p>
              <ul className="mt-5 divide-y divide-ink/10 border-y border-ink/10">
                {results.collections.slice(0, 5).map((c) => (
                  <li key={c.id}>
                    <Link
                      href={c.href}
                      onClick={() => {
                        pushRecentSearch(query);
                        onClose();
                      }}
                      className="group flex items-center gap-4 py-4"
                    >
                      <span className="relative h-14 w-20 shrink-0 overflow-hidden bg-stone">
                        {c.cover ? <FadeImage src={c.cover} alt="" sizes="80px" /> : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-display text-2xl leading-tight group-hover:text-bronze">{c.title}</span>
                        <span className="block truncate text-sm text-muted">
                          {c.photographerName} · {c.category}
                        </span>
                      </span>
                      <Icon name="arrowRight" size={18} className="text-muted transition group-hover:translate-x-1 group-hover:text-ink" />
                    </Link>
                  </li>
                ))}
                {results.collections.length === 0 ? <li className="py-4 text-sm text-muted">No collections match.</li> : null}
              </ul>
            </div>
            <div className="lg:col-span-2">
              <button
                type="button"
                onClick={() => go(query)}
                className="eyebrow inline-flex items-center gap-3 border-b border-ink pb-1 transition hover:text-bronze"
              >
                See all results for “{query.trim()}” <Icon name="arrowRight" size={16} />
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-14 grid gap-14 md:grid-cols-12">
            <div className="md:col-span-4">
              {recents.length > 0 ? (
                <>
                  <div className="flex items-center justify-between">
                    <p className="eyebrow text-muted">Recent searches</p>
                    <button
                      type="button"
                      className="text-xs text-muted underline-offset-4 hover:text-ink hover:underline"
                      onClick={clearRecentSearches}
                    >
                      Clear
                    </button>
                  </div>
                  <ul className="mt-5 space-y-3">
                    {recents.map((term) => (
                      <li key={term}>
                        <button type="button" onClick={() => go(term)} className="flex items-center gap-3 text-lg hover:text-bronze">
                          <Icon name="clock" size={16} className="text-muted" />
                          {term}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
              <p className={`eyebrow text-muted ${recents.length > 0 ? "mt-10" : ""}`}>Try searching</p>
              <ul className="mt-5 space-y-3">
                {SEARCH_SUGGESTIONS.map((term) => (
                  <li key={term}>
                    <button type="button" onClick={() => go(term)} className="serif-italic text-2xl hover:text-bronze">
                      {term}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div className="md:col-span-4">
              <p className="eyebrow text-muted">Trending photographers</p>
              <ul className="mt-5 space-y-5">
                {trending.map((p) => (
                  <li key={p.id}>
                    <Link href={`/photographers/${p.slug}`} onClick={onClose} className="group flex items-center gap-4">
                      <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-stone">
                        {p.portrait ? <FadeImage src={p.portrait} alt="" sizes="48px" /> : null}
                      </span>
                      <span>
                        <span className="block font-display text-xl group-hover:text-bronze">{p.name}</span>
                        <span className="block text-xs text-muted">{p.specialty}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="md:col-span-4">
              <p className="eyebrow text-muted">Popular collections</p>
              <ul className="mt-5 space-y-5">
                {popular.map((c) => (
                  <li key={c.id}>
                    <Link href={c.href} onClick={onClose} className="group flex items-center gap-4">
                      <span className="relative h-16 w-24 shrink-0 overflow-hidden bg-stone">
                        {c.cover ? <FadeImage src={c.cover} alt="" sizes="96px" imgClassName="img-zoom" /> : null}
                      </span>
                      <span>
                        <span className="block font-display text-xl leading-tight group-hover:text-bronze">{c.title}</span>
                        <span className="block text-xs text-muted">{c.photographerName}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
