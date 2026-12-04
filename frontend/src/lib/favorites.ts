"use client";

import { useCallback, useEffect, useState } from "react";

/** Per-device photo bookmarks. The backend has no favorites model yet. */
const KEY = "pixgallery_favorites";
const EVENT = "pixgallery-favorites-changed";

function read(): string[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export function useFavorites() {
  const [favorites, setFavorites] = useState<Set<string>>(new Set());

  useEffect(() => {
    const sync = () => setFavorites(new Set(read()));
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const toggle = useCallback((id: string) => {
    const next = new Set(read());
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    try {
      window.localStorage.setItem(KEY, JSON.stringify([...next]));
    } catch {
      // storage unavailable: keep in-memory state only
    }
    setFavorites(next);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return { favorites, toggle };
}
