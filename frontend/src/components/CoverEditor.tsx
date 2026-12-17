"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/Button";
import DrivePhotoPicker from "@/components/DrivePhotoPicker";
import Icon from "@/components/Icon";
import { authFetch } from "@/lib/auth-client";
import type { Photo } from "@/lib/types";

type CoverEditorProps = {
  /** Photos from the photographer's Drive portfolio (Photo.id is the Drive file id). */
  photos: Photo[];
  currentCoverId: string | null;
};

/** Owner-only "Edit background" button for the profile hero. */
export default function CoverEditor({ photos, currentCoverId }: CoverEditorProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  async function save(fileId: string | null) {
    try {
      const response = await authFetch("/api/profiles/cover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileId }),
      });
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!response.ok || payload.ok === false) {
        return payload.message || "Couldn't save your background. Please try again.";
      }
      setOpen(false);
      router.refresh();
      return null;
    } catch {
      return "Couldn't save your background. Please try again.";
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-12 items-center gap-3 border border-ivory/40 px-6 text-xs font-semibold uppercase tracking-[0.2em] text-ivory backdrop-blur-sm transition-colors duration-500 hover:border-ivory hover:bg-ivory hover:text-ink"
      >
        <Icon name="images" size={16} /> Edit background
      </button>

      <DrivePhotoPicker
        open={open}
        onClose={close}
        photos={photos}
        initialSelected={currentCoverId}
        onSave={save}
        eyebrow="Profile background"
        title={
          <>
            Choose a <span className="serif-italic">cover</span>
          </>
        }
        saveLabel="Use as background"
        emptyState={
          <>
            <Icon name="images" size={32} className="mx-auto text-muted" />
            <p className="mt-6 font-display text-2xl">No portfolio photos yet.</p>
            <p className="mx-auto mt-3 max-w-md text-sm text-muted">
              Link a public Google Drive folder in your profile settings. Its photos appear here to choose from.
            </p>
            <div className="mt-8 flex justify-center">
              <Button href="/profile">Link a Drive folder</Button>
            </div>
          </>
        }
      />
    </>
  );
}
