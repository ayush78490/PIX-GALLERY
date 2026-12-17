"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import CreditAvatar from "@/components/CreditAvatar";
import Icon from "@/components/Icon";
import { pad } from "@/lib/format";
import type { Photo, PhotoCredit } from "@/lib/types";

type LightboxProps = {
  photos: Photo[];
  index: number;
  title: string;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  canDownload: boolean;
  favorites: Set<string>;
  onToggleFavorite: (id: string) => void;
  onShare: (photo: Photo) => void;
  /** Photographer credit: "Clicked by", view more works and book. */
  credit?: PhotoCredit | null;
  /** The signed-in viewer took these photos, so don't offer to book themselves. */
  viewerIsPhotographer?: boolean;
};

export default function Lightbox({
  photos,
  index,
  title,
  onIndexChange,
  onClose,
  canDownload,
  favorites,
  onToggleFavorite,
  onShare,
  credit = null,
  viewerIsPhotographer = false,
}: LightboxProps) {
  const photo = photos[index];
  const [zoomed, setZoomed] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const loaded = loadedId === photo?.id;
  const [downloading, setDownloading] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const count = photos.length;
  const go = useCallback(
    (delta: number) => {
      setZoomed(false);
      onIndexChange((index + delta + count) % count);
    },
    [count, index, onIndexChange],
  );

  // Focus management, scroll lock and restoring focus on close.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      switch (event.key) {
        case "Escape":
          if (zoomed) setZoomed(false);
          else onClose();
          break;
        case "ArrowRight":
          go(1);
          break;
        case "ArrowLeft":
          go(-1);
          break;
        case "+":
        case "=":
          setZoomed(true);
          break;
        case "-":
          setZoomed(false);
          break;
        case "f":
          if (photo) onToggleFavorite(photo.id);
          break;
        case "Tab": {
          // Trap focus inside the dialog.
          const focusables = dialogRef.current?.querySelectorAll<HTMLElement>("button, a[href]");
          if (!focusables || focusables.length === 0) break;
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
          break;
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [go, onClose, onToggleFavorite, photo, zoomed]);

  // Preload neighbours for instant navigation.
  useEffect(() => {
    for (const offset of [1, -1]) {
      const neighbour = photos[(index + offset + count) % count];
      if (neighbour) {
        const img = new Image();
        img.src = neighbour.full;
      }
    }
  }, [count, index, photos]);

  async function handleDownload() {
    if (!photo?.downloadUrl) return;
    setDownloading(true);
    try {
      const response = await fetch(photo.downloadUrl, { mode: "cors" });
      if (!response.ok) throw new Error("download failed");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${pad(index + 1)}.jpg`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      // Cross-origin hosts (e.g. Google Drive) don't allow blob fetches — hand off to the host.
      window.open(photo.downloadUrl, "_blank", "noopener,noreferrer");
    } finally {
      setDownloading(false);
    }
  }

  if (!photo) {
    return null;
  }

  const isFavorite = favorites.has(photo.id);
  const iconButton =
    "flex h-11 w-11 items-center justify-center rounded-full text-ivory/80 transition hover:bg-ivory/10 hover:text-ivory disabled:opacity-40";

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${title} — photo ${index + 1} of ${count}`}
      className="animate-fade fixed inset-0 z-[90] flex flex-col bg-[#0b0b0b] text-ivory"
    >
      {/* Top bar */}
      <div className="relative z-10 flex items-center justify-between gap-4 px-3 py-3 sm:px-6">
        <div className="min-w-0 pl-2">
          <p className="truncate font-display text-lg leading-tight sm:text-xl">{title}</p>
          <p className="tabular text-xs text-ivory/50" aria-live="polite">
            {pad(index + 1)} / {pad(count)}
          </p>
        </div>
        <div className="flex items-center gap-0.5 sm:gap-1">
          <button
            type="button"
            className={iconButton}
            onClick={() => onToggleFavorite(photo.id)}
            aria-pressed={isFavorite}
            aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
          >
            <Icon name="heart" size={19} filled={isFavorite} className={isFavorite ? "text-bronze-soft" : ""} />
          </button>
          <button
            type="button"
            className={`${iconButton} hidden sm:flex`}
            onClick={() => setZoomed((z) => !z)}
            aria-pressed={zoomed}
            aria-label={zoomed ? "Zoom out" : "Zoom in"}
          >
            <Icon name={zoomed ? "zoomOut" : "zoomIn"} size={19} />
          </button>
          <button type="button" className={iconButton} onClick={() => onShare(photo)} aria-label="Share this photo">
            <Icon name="share" size={19} />
          </button>
          {canDownload && photo.downloadUrl ? (
            <button type="button" className={iconButton} onClick={() => void handleDownload()} disabled={downloading} aria-label="Download photo">
              <Icon name="download" size={19} />
            </button>
          ) : (
            <Link
              href="/auth/login"
              className="hidden h-11 items-center px-3 text-[0.6875rem] uppercase tracking-[0.18em] text-ivory/60 hover:text-ivory sm:flex"
            >
              Sign in to download
            </Link>
          )}
          <button ref={closeRef} type="button" className={iconButton} onClick={onClose} aria-label="Close viewer">
            <Icon name="close" size={20} />
          </button>
        </div>
      </div>

      {/* Stage */}
      <div
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-2 sm:px-20"
        onTouchStart={(event) => {
          const touch = event.touches[0];
          touchStart.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={(event) => {
          const start = touchStart.current;
          touchStart.current = null;
          if (!start || zoomed) return;
          const touch = event.changedTouches[0];
          const dx = touch.clientX - start.x;
          const dy = touch.clientY - start.y;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
          else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) onClose();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        {!loaded ? (
          <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <span className="h-10 w-10 animate-spin rounded-full border border-ivory/15 border-t-ivory/70" />
          </div>
        ) : null}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={photo.id}
          src={photo.full}
          alt={photo.alt}
          referrerPolicy="no-referrer"
          onLoad={() => setLoadedId(photo.id)}
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            setOrigin(`${((event.clientX - rect.left) / rect.width) * 100}% ${((event.clientY - rect.top) / rect.height) * 100}%`);
            setZoomed((z) => !z);
          }}
          onMouseMove={(event) => {
            if (!zoomed) return;
            const rect = event.currentTarget.getBoundingClientRect();
            setOrigin(`${((event.clientX - rect.left) / rect.width) * 100}% ${((event.clientY - rect.top) / rect.height) * 100}%`);
          }}
          style={{ transformOrigin: origin }}
          className={`max-h-full max-w-full select-none object-contain transition-[opacity,transform] duration-500 ease-editorial ${
            loaded ? "opacity-100" : "opacity-0"
          } ${zoomed ? "scale-[2.2] cursor-zoom-out" : "cursor-zoom-in"}`}
          draggable={false}
        />

        {count > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              className="absolute left-2 top-1/2 hidden h-14 w-14 -translate-y-1/2 items-center justify-center rounded-full border border-ivory/15 text-ivory/80 transition hover:border-ivory/60 hover:text-ivory sm:flex"
              aria-label="Previous photo"
            >
              <Icon name="chevronLeft" size={22} />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              className="absolute right-2 top-1/2 hidden h-14 w-14 -translate-y-1/2 items-center justify-center rounded-full border border-ivory/15 text-ivory/80 transition hover:border-ivory/60 hover:text-ivory sm:flex"
              aria-label="Next photo"
            >
              <Icon name="chevronRight" size={22} />
            </button>
          </>
        ) : null}
      </div>

      {/* Bottom bar: photographer credit + actions */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-ivory/10 px-5 py-4 sm:px-8">
        {credit ? (
          <div className="flex min-w-0 items-center gap-3">
            <CreditAvatar credit={credit} size="h-10 w-10 text-lg" />
            <div className="min-w-0">
              <p className="text-[0.625rem] uppercase tracking-[0.2em] text-ivory/50">Clicked by</p>
              <p className="truncate font-display text-lg leading-tight">{credit.name}</p>
            </div>
          </div>
        ) : (
          <p className="line-clamp-1 max-w-[60%] text-xs text-ivory/50">{photo.alt}</p>
        )}

        <p className="hidden text-xs text-ivory/40 2xl:block">← → navigate · + zoom · F favorite · Esc close</p>

        <div className="flex items-center gap-2">
          <div className="flex items-center sm:hidden">
            <button type="button" onClick={() => go(-1)} className={iconButton} aria-label="Previous photo">
              <Icon name="chevronLeft" size={20} />
            </button>
            <button type="button" onClick={() => go(1)} className={iconButton} aria-label="Next photo">
              <Icon name="chevronRight" size={20} />
            </button>
          </div>
          {credit?.profileHref ? (
            <Link
              href={credit.profileHref}
              onClick={onClose}
              className="flex h-10 items-center gap-2 border border-ivory/25 px-4 text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-ivory/85 transition-colors hover:border-ivory hover:text-ivory"
            >
              View more works <Icon name="arrowRight" size={13} className="hidden sm:block" />
            </Link>
          ) : null}
          {credit?.bookingHref && !viewerIsPhotographer ? (
            <Link
              href={credit.bookingHref}
              onClick={onClose}
              className="flex h-10 items-center bg-ivory px-4 text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-ink transition-colors hover:bg-bronze-soft"
            >
              Book {credit.name.split(" ")[0]}
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
