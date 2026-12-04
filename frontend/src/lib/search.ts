"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { getMemberCollections, getMemberPhotographers } from "@/lib/api";
import { showcaseCollections, showcasePhotographers } from "@/lib/showcase";
import type { Category, Collection, Photographer } from "@/lib/types";

export type SearchIndex = {
  photographers: Photographer[];
  collections: Collection[];
};

const SHOWCASE_INDEX: SearchIndex = {
  photographers: showcasePhotographers,
  collections: showcaseCollections,
};

let indexPromise: Promise<SearchIndex> | null = null;

function loadIndex(): Promise<SearchIndex> {
  if (!indexPromise) {
    indexPromise = Promise.all([getMemberPhotographers(), getMemberCollections()])
      .then(([members, memberCollections]) => {
        const slugs = new Set(members.map((m) => m.slug));
        return {
          photographers: [...members, ...showcasePhotographers.filter((p) => !slugs.has(p.slug))],
          collections: [...memberCollections, ...showcaseCollections],
        };
      })
      .catch(() => SHOWCASE_INDEX);
  }
  return indexPromise;
}

/** Loads the search index once per page session. Showcase results are available immediately. */
export function useSearchIndex(enabled = true) {
  const [index, setIndex] = useState<SearchIndex>(SHOWCASE_INDEX);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    let active = true;
    loadIndex().then((next) => {
      if (active) {
        setIndex(next);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [enabled]);

  return { index, loading };
}

function normalise(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "");
}

function score(haystacks: (string | null | undefined)[], tokens: string[]) {
  if (tokens.length === 0) {
    return 1;
  }
  const text = normalise(haystacks.filter(Boolean).join(" \u0001 "));
  let total = 0;
  for (const token of tokens) {
    const at = text.indexOf(token);
    if (at === -1) {
      return 0;
    }
    total += at === 0 || /[\s\u0001,&/-]/.test(text[at - 1] ?? "") ? 3 : 1;
  }
  return total;
}

export function searchIndex(index: SearchIndex, query: string, category?: Category | null) {
  const tokens = normalise(query).split(/\s+/).filter(Boolean);

  const photographers = index.photographers
    .filter((p) => !category || p.categories.includes(category) || p.specialty.includes(category))
    .map((p) => ({ item: p, rank: score([p.name, p.specialty, p.location, p.categories.join(" "), p.bio], tokens) }))
    .filter((r) => r.rank > 0)
    .sort((a, b) => b.rank - a.rank)
    .map((r) => r.item);

  const collections = index.collections
    .filter((c) => !category || c.category === category)
    .map((c) => ({
      item: c,
      rank: score([c.title, c.photographerName, c.category, c.location, c.description], tokens),
    }))
    .filter((r) => r.rank > 0)
    .sort((a, b) => b.rank - a.rank)
    .map((r) => r.item);

  return { photographers, collections };
}

// ───────────────────────── Recent searches (per-device convenience) ─────────────────────────

const RECENTS_KEY = "pixgallery_recent_searches";
const RECENTS_EVENT = "pixgallery-recents-changed";

function readRaw(): string {
  try {
    return window.localStorage.getItem(RECENTS_KEY) ?? "";
  } catch {
    return "";
  }
}

function parseRecents(raw: string): string[] {
  try {
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string").slice(0, 6) : [];
  } catch {
    return [];
  }
}

export function readRecentSearches(): string[] {
  return parseRecents(readRaw());
}

function subscribeRecents(onChange: () => void) {
  window.addEventListener(RECENTS_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(RECENTS_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Recent searches from this device, kept in sync across components and tabs. */
export function useRecentSearches(): string[] {
  const raw = useSyncExternalStore(subscribeRecents, readRaw, () => "");
  return useMemo(() => parseRecents(raw), [raw]);
}

export function pushRecentSearch(query: string) {
  const value = query.trim();
  if (!value) {
    return;
  }
  try {
    const next = [value, ...readRecentSearches().filter((v) => v.toLowerCase() !== value.toLowerCase())].slice(0, 6);
    window.localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(RECENTS_EVENT));
  } catch {
    // storage unavailable — recents are a convenience only
  }
}

export function clearRecentSearches() {
  try {
    window.localStorage.removeItem(RECENTS_KEY);
    window.dispatchEvent(new Event(RECENTS_EVENT));
  } catch {
    // ignore
  }
}

export const SEARCH_SUGGESTIONS = [
  "Lake Como wedding",
  "Copenhagen architecture",
  "Fashion week",
  "Studio portraits",
  "Iceland landscape",
];
