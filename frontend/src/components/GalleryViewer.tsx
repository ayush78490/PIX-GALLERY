"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import CreditAvatar from "@/components/CreditAvatar";
import FadeImage from "@/components/FadeImage";
import Icon from "@/components/Icon";
import Lightbox from "@/components/Lightbox";
import { getSession } from "@/lib/auth-client";
import { useFavorites } from "@/lib/favorites";
import { pad } from "@/lib/format";
import type { Photo, PhotoCredit } from "@/lib/types";

type GalleryViewerProps = {
  photos: Photo[];
  title: string;
  /** Photographer credit shown on hover and in the full-size viewer. */
  credit?: PhotoCredit | null;
};

type Layout = "canvas" | "masonry" | "grid";

const LAYOUTS: Layout[] = ["masonry", "canvas", "grid"];

// ───────────── Pinterest-style masonry helpers ─────────────

/** Breakpoint → column count, widest first. */
const COLUMN_BREAKPOINTS: [minWidth: number, columns: number][] = [
  [1536, 5],
  [1024, 4],
  [640, 3],
];

function columnCountNow() {
  for (const [minWidth, columns] of COLUMN_BREAKPOINTS) {
    if (window.matchMedia(`(min-width: ${minWidth}px)`).matches) return columns;
  }
  return 2;
}

function subscribeToColumns(onChange: () => void) {
  const queries = COLUMN_BREAKPOINTS.map(([minWidth]) => window.matchMedia(`(min-width: ${minWidth}px)`));
  queries.forEach((query) => query.addEventListener("change", onChange));
  return () => queries.forEach((query) => query.removeEventListener("change", onChange));
}

/** Responsive column count; the server renders 4 and the client corrects it after hydration. */
function useColumnCount() {
  return useSyncExternalStore(subscribeToColumns, columnCountNow, () => 4);
}

/** Small, stable string hash so a photo always gets the same crop. */
function hashOf(value: string) {
  let hash = 0;
  for (let i = 0; i < value.length; i++) hash = (hash * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(hash);
}

/**
 * Pin shape: keeps the photo's orientation but varies the crop a little, so a
 * folder of same-sized phone photos still gets the staggered Pinterest rhythm.
 * The full, uncropped photo is always one click away in the viewer.
 */
function pinRatio(photo: Photo) {
  const natural = photo.width && photo.height ? photo.width / photo.height : 3 / 4;
  const options =
    natural < 0.9 ? [natural, 2 / 3, 3 / 4, 4 / 5, 0.6] : natural > 1.1 ? [natural, 4 / 3, 1, 5 / 4] : [1, 4 / 5, 5 / 4];
  const ratio = options[hashOf(photo.id) % options.length];
  return Math.min(Math.max(ratio, 0.56), 1.8);
}

/** Fills columns left to right, always adding to the shortest one, like Pinterest. */
function distribute(photos: Photo[], columns: number) {
  const lanes: { photo: Photo; index: number; ratio: number }[][] = Array.from({ length: columns }, () => []);
  const heights = new Array<number>(columns).fill(0);
  photos.forEach((photo, index) => {
    const ratio = pinRatio(photo);
    let shortest = 0;
    for (let lane = 1; lane < columns; lane++) if (heights[lane] < heights[shortest] - 0.01) shortest = lane;
    lanes[shortest].push({ photo, index, ratio });
    heights[shortest] += 1 / ratio;
  });
  return lanes;
}

/** Width ÷ height, clamped so a panorama or a sliver can't wreck a row. */
function ratioOf(photo: Photo) {
  if (!photo.width || !photo.height) return 4 / 3;
  return Math.min(Math.max(photo.width / photo.height, 0.5), 3);
}

export default function GalleryViewer({ photos, title, credit: galleryCredit = null }: GalleryViewerProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  // Pinterest-style masonry by default; canvas (justified rows) and grid are one click away.
  const [layout, setLayout] = useState<Layout>("masonry");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const signedIn = viewerId !== null;
  /** A photo's own credit (multi-photographer libraries) or the gallery's. */
  const creditFor = (photo: Photo | undefined) => photo?.credit ?? galleryCredit;
  const [toast, setToast] = useState<string | null>(null);
  const { favorites, toggle } = useFavorites();
  const columnCount = useColumnCount();

  const visible = useMemo(
    () => (onlyFavorites ? photos.filter((p) => favorites.has(p.id)) : photos),
    [favorites, onlyFavorites, photos],
  );
  const lanes = useMemo(() => distribute(visible, columnCount), [visible, columnCount]);
  const favoriteCount = useMemo(() => photos.filter((p) => favorites.has(p.id)).length, [favorites, photos]);

  useEffect(() => {
    getSession()
      .then((session) => setViewerId(session?.user?.id ?? null))
      .catch(() => setViewerId(null));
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

  function renderTile(photo: Photo, index: number, frameClass: string, frameStyle: React.CSSProperties | undefined, sizes: string) {
    const isFavorite = favorites.has(photo.id);
    const credit = creditFor(photo);
    return (
      <div className="group relative">
        <button
          type="button"
          onClick={() => open(index)}
          className={`group/tile relative block w-full overflow-hidden bg-stone ${frameClass}`}
          style={frameStyle}
          aria-label={`Open photo ${index + 1}: ${photo.alt}`}
        >
          <FadeImage src={photo.src} alt={photo.alt} sizes={sizes} imgClassName="img-zoom" />
          <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-black/0 to-black/0 opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-focus-visible/tile:opacity-100" />
          <span className="pointer-events-none absolute inset-x-3 bottom-3 flex translate-y-1 items-center justify-between gap-3 text-ivory opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible/tile:translate-y-0 group-focus-visible/tile:opacity-100">
            {credit ? (
              <span className="flex min-w-0 items-center gap-2">
                <CreditAvatar credit={credit} size="h-7 w-7 text-sm" />
                <span className="truncate text-left text-[0.8125rem] leading-tight">{credit.name}</span>
              </span>
            ) : (
              <span />
            )}
            <span className="tabular shrink-0 text-[0.6875rem] text-ivory/75">{pad(index + 1)}</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => toggle(photo.id)}
          aria-pressed={isFavorite}
          aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
          className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-ivory/90 text-ink backdrop-blur transition-all duration-500 hover:scale-105 focus-visible:opacity-100 ${
            isFavorite ? "opacity-100" : "opacity-100 md:opacity-0 md:group-hover:opacity-100"
          }`}
        >
          <Icon name="heart" size={15} filled={isFavorite} className={isFavorite ? "text-bronze" : ""} />
        </button>
      </div>
    );
  }

  function renderPin(photo: Photo, index: number, ratio: number) {
    const isFavorite = favorites.has(photo.id);
    const credit = creditFor(photo);
    return (
      <div className="group relative overflow-hidden rounded-2xl bg-stone shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-shadow duration-500 hover:shadow-[0_18px_40px_-18px_rgba(0,0,0,0.45)]">
        <button
          type="button"
          onClick={() => open(index)}
          className="group/tile relative block w-full cursor-zoom-in"
          style={{ aspectRatio: String(ratio) }}
          aria-label={`Open photo ${index + 1}${credit ? ` by ${credit.name}` : ""}: ${photo.alt}`}
        >
          <FadeImage
            src={photo.src}
            alt={photo.alt}
            sizes="(min-width: 1536px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            imgClassName="img-zoom"
          />
          {/* Hover veil */}
          <span className="pointer-events-none absolute inset-0 bg-black/0 transition-colors duration-500 group-hover:bg-black/30 group-focus-visible/tile:bg-black/30" />
          <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/65 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-focus-visible/tile:opacity-100" />
          {/* Photographer credit */}
          {credit ? (
            <span className="pointer-events-none absolute bottom-3 left-3 right-14 flex translate-y-2 items-center gap-2 text-ivory opacity-0 transition-all duration-500 ease-editorial group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible/tile:translate-y-0 group-focus-visible/tile:opacity-100">
              <CreditAvatar credit={credit} size="h-8 w-8 text-sm ring-2 ring-white/70" />
              <span className="min-w-0 text-left leading-tight">
                <span className="block text-[0.625rem] uppercase tracking-[0.18em] text-ivory/70">Clicked by</span>
                <span className="block truncate text-sm font-medium">{credit.name}</span>
              </span>
            </span>
          ) : null}
        </button>

        {/* Save (favourite): pill on hover for desktop, always-visible heart on touch screens */}
        <button
          type="button"
          onClick={() => toggle(photo.id)}
          aria-pressed={isFavorite}
          aria-label={isFavorite ? "Remove from favorites" : "Save to favorites"}
          className={`absolute right-2.5 top-2.5 flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] transition-all duration-300 md:px-4 ${
            isFavorite
              ? "bg-ink text-ivory"
              : "bg-ivory/90 text-ink backdrop-blur md:bg-bronze md:text-ivory md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
          } hover:scale-[1.04]`}
        >
          <Icon name="heart" size={14} filled={isFavorite} />
          <span className="hidden md:inline">{isFavorite ? "Saved" : "Save"}</span>
        </button>

        {/* Share */}
        <button
          type="button"
          onClick={() => void share(photo)}
          aria-label="Share this photo"
          className="absolute bottom-2.5 right-2.5 hidden h-9 w-9 items-center justify-center rounded-full bg-ivory/90 text-ink opacity-0 backdrop-blur transition-all duration-300 hover:scale-105 focus-visible:opacity-100 group-hover:opacity-100 md:flex"
        >
          <Icon name="share" size={15} />
        </button>
      </div>
    );
  }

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
            {LAYOUTS.map((option) => (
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
      ) : layout === "masonry" ? (
        // Pinterest-style: independent columns filled left to right, shortest first.
        <div className="flex items-start gap-2.5 sm:gap-4">
          {lanes.map((lane, laneIndex) => (
            <ul key={laneIndex} className="flex min-w-0 flex-1 flex-col gap-2.5 sm:gap-4">
              {lane.map(({ photo, index, ratio }) => (
                <li key={photo.id} className="animate-rise" style={{ ["--rise-delay" as string]: `${Math.min(index, 12) * 40}ms` }}>
                  {renderPin(photo, index, ratio)}
                </li>
              ))}
            </ul>
          ))}
        </div>
      ) : layout === "canvas" ? (
        // Justified rows: each tile grows in proportion to its aspect ratio, so every
        // row ends up the same height and spans the full width. The trailing spacer
        // soaks up the leftover space so the last row isn't stretched.
        <ul className="flex flex-wrap gap-2 [--row-h:170px] after:block after:grow-[999] after:content-[''] sm:[--row-h:220px] md:gap-3 lg:[--row-h:300px] 2xl:[--row-h:360px]">
          {visible.map((photo, index) => {
            const ratio = ratioOf(photo);
            return (
              <li key={photo.id} style={{ flexGrow: ratio * 100, flexBasis: `calc(var(--row-h) * ${ratio})` }}>
                {renderTile(photo, index, "", { aspectRatio: String(ratio) }, "(min-width: 1024px) 40vw, (min-width: 640px) 50vw, 100vw")}
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
          {visible.map((photo, index) => (
            <li key={photo.id}>{renderTile(photo, index, "aspect-square", undefined, "(min-width: 1024px) 25vw, 50vw")}</li>
          ))}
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
          credit={creditFor(visible[openIndex])}
          viewerIsPhotographer={Boolean(creditFor(visible[openIndex])?.userId && viewerId === creditFor(visible[openIndex])?.userId)}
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
