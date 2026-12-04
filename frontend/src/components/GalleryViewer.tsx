"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import FadeImage from "@/components/FadeImage";
import Icon from "@/components/Icon";
import Lightbox from "@/components/Lightbox";
import { getSession } from "@/lib/auth-client";
import { useFavorites } from "@/lib/favorites";
import { pad } from "@/lib/format";
import type { Photo } from "@/lib/types";

type GalleryViewerProps = {
  photos: Photo[];
  title: string;
};

type Layout = "masonry" | "grid";

export default function GalleryViewer({ photos, title }: GalleryViewerProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [layout, setLayout] = useState<Layout>("masonry");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const { favorites, toggle } = useFavorites();

  const visible = useMemo(
    () => (onlyFavorites ? photos.filter((p) => favorites.has(p.id)) : photos),
    [favorites, onlyFavorites, photos],
  );
  const favoriteCount = useMemo(() => photos.filter((p) => favorites.has(p.id)).length, [favorites, photos]);

  useEffect(() => {
    getSession()
      .then((session) => setSignedIn(Boolean(session?.user)))
      .catch(() => setSignedIn(false));
  }, []);

  // Deep link: ?photo=<id> opens that photo.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("photo");
    if (id) {
      const at = photos.findIndex((p) => p.id === id);
      // The URL is only readable after hydration, so this must run post-mount.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (at >= 0) setOpenIndex(at);
    }
  }, [photos]);

  const syncUrl = useCallback((photo: Photo | null) => {
    const url = new URL(window.location.href);
    if (photo) url.searchParams.set("photo", photo.id);
    else url.searchParams.delete("photo");
    window.history.replaceState(window.history.state, "", url);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  const share = useCallback(
    async (photo?: Photo) => {
      const url = new URL(window.location.href);
      if (photo) url.searchParams.set("photo", photo.id);
      else url.searchParams.delete("photo");
      const link = url.toString();
      try {
        if (navigator.share) {
          await navigator.share({ title, url: link });
          return;
        }
        await navigator.clipboard.writeText(link);
        setToast("Link copied to clipboard");
      } catch (error) {
        if ((error as Error)?.name !== "AbortError") {
          setToast("Couldn't share — copy the address bar link instead");
        }
      }
    },
    [title],
  );

  const open = (index: number) => {
    setOpenIndex(index);
    syncUrl(visible[index]);
  };

  if (photos.length === 0) {
    return (
      <div className="border-y border-ink/10 py-24 text-center">
        <Icon name="images" size={32} className="mx-auto text-muted" />
        <p className="mt-6 font-display text-3xl">Photographs are on their way.</p>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted">
          This gallery is connected to Google Drive. Images appear here as soon as the folder finishes syncing.
        </p>
      </div>
    );
  }

  return (
    <div>
      {/* Toolbar */}
      <div className="sticky top-16 z-20 -mx-4 mb-10 flex items-center justify-between gap-4 border-b border-ink/10 bg-ivory/90 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6 md:-mx-10 md:px-10">
        <div className="flex items-center gap-1" role="group" aria-label="Filter photos">
          <button
            type="button"
            onClick={() => setOnlyFavorites(false)}
            aria-pressed={!onlyFavorites}
            className={`px-3 py-2 text-xs uppercase tracking-[0.16em] transition-colors ${!onlyFavorites ? "text-ink" : "text-muted hover:text-ink"}`}
          >
            All <span className="tabular">{pad(photos.length)}</span>
          </button>
          <button
            type="button"
            onClick={() => setOnlyFavorites(true)}
            aria-pressed={onlyFavorites}
            className={`flex items-center gap-2 px-3 py-2 text-xs uppercase tracking-[0.16em] transition-colors ${onlyFavorites ? "text-ink" : "text-muted hover:text-ink"}`}
          >
            <Icon name="heart" size={14} filled={onlyFavorites} /> Favorites <span className="tabular">{pad(favoriteCount)}</span>
          </button>
        </div>
        <div className="flex items-center gap-1">
          <div className="hidden items-center sm:flex" role="group" aria-label="Layout">
            {(["masonry", "grid"] as Layout[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setLayout(option)}
                aria-pressed={layout === option}
                className={`px-3 py-2 text-xs uppercase tracking-[0.16em] transition-colors ${layout === option ? "text-ink" : "text-muted hover:text-ink"}`}
              >
                {option}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void share()}
            className="ml-2 flex items-center gap-2 border border-ink/20 px-4 py-2 text-xs uppercase tracking-[0.16em] transition-colors hover:border-ink hover:bg-ink hover:text-ivory"
          >
            <Icon name="link" size={14} /> Share
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="py-24 text-center">
          <p className="font-display text-3xl">No favorites yet.</p>
          <p className="mt-3 text-sm text-muted">Open a photo and tap the heart — or press F — to keep it here.</p>
        </div>
      ) : (
        <ul className={layout === "masonry" ? "columns-1 gap-4 sm:columns-2 md:gap-6 lg:columns-3" : "grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-4 lg:grid-cols-4"}>
          {visible.map((photo, index) => {
            const ratio =
              layout === "grid"
                ? "aspect-square"
                : photo.width && photo.height
                  ? ""
                  : ["aspect-[4/5]", "aspect-[3/4]", "aspect-[4/3]", "aspect-[2/3]", "aspect-square"][index % 5];
            return (
              <li key={photo.id} className={layout === "masonry" ? "mb-4 break-inside-avoid md:mb-6" : ""}>
                <div className="group relative">
                  <button
                    type="button"
                    onClick={() => open(index)}
                    className={`relative block w-full overflow-hidden bg-stone ${ratio}`}
                    style={layout === "masonry" && photo.width && photo.height ? { aspectRatio: `${photo.width} / ${photo.height}` } : undefined}
                    aria-label={`Open photo ${index + 1}: ${photo.alt}`}
                  >
                    <FadeImage
                      src={photo.src}
                      alt={photo.alt}
                      sizes={layout === "grid" ? "(min-width: 1024px) 25vw, 50vw" : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"}
                      imgClassName="img-zoom"
                    />
                    <span className="pointer-events-none absolute inset-0 bg-black/0 transition-colors duration-500 group-hover:bg-black/15" />
                    <span className="tabular pointer-events-none absolute bottom-3 left-3 text-[0.6875rem] text-ivory opacity-0 transition-opacity duration-500 group-hover:opacity-100">
                      {pad(index + 1)}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggle(photo.id)}
                    aria-pressed={favorites.has(photo.id)}
                    aria-label={favorites.has(photo.id) ? "Remove from favorites" : "Add to favorites"}
                    className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-ivory/90 text-ink backdrop-blur transition-all duration-500 hover:scale-105 focus-visible:opacity-100 ${
                      favorites.has(photo.id) ? "opacity-100" : "opacity-100 md:opacity-0 md:group-hover:opacity-100"
                    }`}
                  >
                    <Icon name="heart" size={15} filled={favorites.has(photo.id)} className={favorites.has(photo.id) ? "text-bronze" : ""} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Portalled to <body> so no ancestor stacking context can trap it beneath the header. */}
      {openIndex !== null && visible[openIndex]
        ? createPortal(
        <Lightbox
          photos={visible}
          index={openIndex}
          title={title}
          canDownload={signedIn}
          favorites={favorites}
          onToggleFavorite={toggle}
          onShare={(photo) => void share(photo)}
          onIndexChange={(next) => {
            setOpenIndex(next);
            syncUrl(visible[next]);
          }}
          onClose={() => {
            setOpenIndex(null);
            syncUrl(null);
          }}
        />,
            document.body,
          )
        : null}

      {toast
        ? createPortal(
            <div role="status" className="animate-fade fixed bottom-6 left-1/2 z-[95] -translate-x-1/2 bg-ink px-5 py-3 text-sm text-ivory shadow-lg">
              {toast}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
