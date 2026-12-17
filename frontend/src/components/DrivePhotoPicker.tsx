"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Button from "@/components/Button";
import FadeImage from "@/components/FadeImage";
import Icon from "@/components/Icon";
import Loader from "@/components/Loader";
import { driveImage } from "@/lib/images";

export type PickablePhoto = { id: string; alt?: string; width?: number | null; height?: number | null };

type DrivePhotoPickerProps = {
  open: boolean;
  onClose: () => void;
  /** Photos to choose from (id = Drive file id). null while they're loading. */
  photos: PickablePhoto[] | null;
  /** Shown instead of the grid when the photos couldn't be loaded. */
  loadError?: string | null;
  /** Currently chosen photo; null = automatic (first photo). */
  initialSelected: string | null;
  /** Persist the choice. Resolve with an error message to keep the dialog open, or null on success. */
  onSave: (fileId: string | null) => Promise<string | null>;
  eyebrow: string;
  title: ReactNode;
  /** Tailwind aspect classes for the live preview, shaped like where the photo will be shown. */
  previewAspect?: string;
  /** Rendered when there are no photos at all. */
  emptyState?: ReactNode;
  saveLabel?: string;
};

/** Modal for choosing one photo from a Google Drive folder, with a live preview. */
export default function DrivePhotoPicker({
  open,
  onClose,
  photos,
  loadError = null,
  initialSelected,
  onSave,
  eyebrow,
  title,
  previewAspect = "aspect-[16/7] md:aspect-[21/7]",
  emptyState = null,
  saveLabel = "Use this photo",
}: DrivePhotoPickerProps) {
  const [selected, setSelected] = useState<string | null>(initialSelected);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastOpen, setLastOpen] = useState(open);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Reset the selection each time the dialog opens (state derived from props, no effect needed).
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) {
      setSelected(initialSelected);
      setError(null);
    }
  }

  // Scroll lock, initial focus, Escape and a simple focus trap while open.
  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      } else if (event.key === "Tab") {
        const focusables = dialogRef.current?.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]");
        if (!focusables || focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const previewId = selected ?? photos?.[0]?.id ?? null;
  const changed = selected !== initialSelected;

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const message = await onSave(selected);
      if (message) setError(message);
    } finally {
      setSaving(false);
    }
  }

  return createPortal(
    <div
      className="animate-fade fixed inset-0 z-[90] flex items-end justify-center bg-noir/70 backdrop-blur-sm sm:items-center sm:p-6"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drive-picker-title"
        className="flex max-h-[92svh] w-full max-w-5xl flex-col bg-ivory text-ink shadow-[0_40px_120px_-30px_rgba(0,0,0,0.6)]"
      >
        <div className="flex items-start justify-between gap-6 border-b border-ink/10 px-5 py-5 md:px-8">
          <div>
            <p className="eyebrow text-bronze">{eyebrow}</p>
            <h2 id="drive-picker-title" className="mt-2 font-display text-3xl">
              {title}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-ink/5"
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        {loadError ? (
          <div className="px-5 py-16 text-center md:px-8">
            <p className="font-display text-2xl">Couldn&apos;t load the folder.</p>
            <p className="mx-auto mt-3 max-w-md text-sm text-muted">{loadError}</p>
          </div>
        ) : photos === null ? (
          <div className="py-20">
            <Loader label="Loading photos from Google Drive" />
          </div>
        ) : photos.length === 0 ? (
          <div className="px-5 py-16 text-center md:px-8">{emptyState}</div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className={`relative w-full overflow-hidden bg-noir ${previewAspect}`}>
              {previewId ? <FadeImage key={previewId} src={driveImage(previewId, 1600)} alt="" sizes="(min-width: 1024px) 64rem, 100vw" /> : null}
              <div className="absolute inset-0 bg-gradient-to-t from-noir via-noir/40 to-noir/20" />
              <p className="absolute bottom-4 left-5 font-display text-3xl text-ivory md:left-8 md:text-4xl">Preview</p>
              <span className="absolute right-4 top-4 bg-noir/60 px-3 py-1 text-[0.6875rem] uppercase tracking-[0.16em] text-ivory/85">
                {selected ? "Selected photo" : "Automatic"}
              </span>
            </div>

            <div className="px-5 py-6 md:px-8">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted">
                  From Google Drive <span className="tabular">({photos.length})</span>. Wide, landscape photos work best.
                </p>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-pressed={selected === null}
                  className={`text-xs uppercase tracking-[0.16em] transition-colors ${selected === null ? "text-ink" : "text-muted hover:text-ink"}`}
                >
                  {selected === null ? <Icon name="check" size={12} className="mr-1.5 inline" /> : null}
                  Automatic (first photo)
                </button>
              </div>

              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {photos.map((photo) => {
                  const isSelected = selected === photo.id;
                  const portrait = photo.width && photo.height ? photo.height > photo.width : false;
                  return (
                    <li key={photo.id}>
                      <button
                        type="button"
                        onClick={() => setSelected(photo.id)}
                        aria-pressed={isSelected}
                        aria-label={`Choose ${photo.alt || "this photo"}`}
                        className={`group relative block aspect-[3/2] w-full overflow-hidden bg-stone transition ${
                          isSelected ? "ring-2 ring-ink ring-offset-2 ring-offset-ivory" : "hover:opacity-90"
                        }`}
                      >
                        <FadeImage src={driveImage(photo.id, 480)} alt="" sizes="200px" imgClassName="img-zoom" />
                        {isSelected ? (
                          <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-ink text-ivory">
                            <Icon name="check" size={14} />
                          </span>
                        ) : null}
                        {portrait ? (
                          <span className="pointer-events-none absolute bottom-2 left-2 bg-noir/60 px-2 py-0.5 text-[0.625rem] uppercase tracking-[0.14em] text-ivory/85 opacity-0 transition-opacity group-hover:opacity-100">
                            Portrait
                          </span>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        )}

        {photos && photos.length > 0 && !loadError ? (
          <div className="flex flex-col-reverse gap-3 border-t border-ink/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between md:px-8">
            <div role="status" aria-live="polite" className="text-sm text-[#a1392b]">
              {error}
            </div>
            <div className="flex gap-3">
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button onClick={() => void save()} disabled={saving || !changed}>
                {saving ? "Saving…" : saveLabel}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
