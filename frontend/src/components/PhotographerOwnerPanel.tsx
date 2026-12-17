"use client";

import { useEffect, useMemo, useState } from "react";
import Button from "@/components/Button";
import { backendUrl, getSession, type AuthSession } from "@/lib/auth-client";

type PhotographerOwnerPanelProps = {
  photographerId: string;
};

function toSlug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function PhotographerOwnerPanel({ photographerId }: PhotographerOwnerPanelProps) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const routeSlug = useMemo(() => toSlug(photographerId), [photographerId]);

  useEffect(() => {
    getSession().then((currentSession) => {
      setSession(currentSession);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    setName(session?.user?.name ?? "");
    setPreview(session?.user?.image ?? null);
    setSelectedImage(null);
  }, [session]);

  const isOwner = useMemo(() => {
    const user = session?.user;
    if (!user || user.role !== "photographer") {
      return false;
    }

    return toSlug(user.name ?? "") === toSlug(photographerId);
  }, [photographerId, session]);

  async function handleImageUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const nextPreview = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.onerror = () => reject(new Error("Unable to read image file."));
      reader.readAsDataURL(file);
    });

    setSelectedImage(nextPreview);
    setPreview(nextPreview);
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const userId = session?.user?.id;
    if (!userId) {
      setError("You must be signed in to edit your profile.");
      return;
    }

    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      const response = await fetch(`${backendUrl}/api/profiles`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          userId,
          name,
          ...(selectedImage ? { image: selectedImage } : {}),
          displayName: name,
        }),
      });

      const payload = (await response.json()) as { ok?: boolean; message?: string };

      if (!response.ok || payload.ok === false) {
        setError(payload.message || "Failed to update profile.");
        return;
      }

      if (toSlug(name) !== routeSlug && typeof window !== "undefined") {
        window.location.assign(`/photographers/${encodeURIComponent(name)}`);
        return;
      }

      setMessage("Profile updated successfully.");
      setSession((currentSession) =>
        currentSession
          ? {
              ...currentSession,
              user: {
                ...currentSession.user,
                name,
                image: selectedImage ?? currentSession.user?.image,
              },
            }
          : currentSession,
      );
    } catch {
      setError("Failed to update profile.");
    } finally {
      setSaving(false);
    }
  }

  if (loading || !isOwner) {
    return null;
  }

  return (
    <section aria-labelledby="owner-panel-title" className="mt-16 grid gap-12 border border-ink/10 bg-stone/60 p-6 md:p-10 lg:grid-cols-[1.3fr_0.7fr]">
      <div>
        <p className="eyebrow text-bronze">Owner only</p>
        <h2 id="owner-panel-title" className="mt-3 font-display text-3xl">
          Edit your <span className="serif-italic">profile</span>
        </h2>
        <form className="mt-8 grid gap-6" onSubmit={handleSave}>
          <div className="flex items-center gap-5">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="h-20 w-20 rounded-full object-cover" src={preview} alt={name || "Profile photo"} />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-ink font-display text-3xl text-ivory">
                {(name || "P").charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <label htmlFor="owner-photo" className="inline-flex cursor-pointer border-b border-ink pb-0.5 text-sm hover:text-bronze">
                Choose a new photo
              </label>
              <input
                id="owner-photo"
                className="sr-only"
                type="file"
                accept="image/*"
                onChange={(event) => {
                  void handleImageUpload(event);
                }}
              />
              <p className="mt-2 text-xs text-muted">If you don&apos;t choose a file, your current avatar stays unchanged.</p>
            </div>
          </div>

          <div>
            <label htmlFor="owner-name" className="field-label">
              Display name
            </label>
            <input id="owner-name" className="field" placeholder="Rename your profile" value={name} onChange={(event) => setName(event.target.value)} />
          </div>

          <div role="status" aria-live="polite">
            {message ? <p className="text-sm text-[#3f6b4a]">{message}</p> : null}
            {error ? <p className="text-sm text-[#a1392b]">{error}</p> : null}
          </div>

          <div>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </div>

      <div className="border-t border-ink/10 pt-8 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
        <p className="eyebrow text-muted">Your studio</p>
        <p className="mt-4 text-sm leading-relaxed text-ink/75">
          Publish new galleries from Google Drive, manage bookings and update your business details.
        </p>
        <div className="mt-8 grid gap-3">
          <Button href="/events/new" size="sm">
            New gallery
          </Button>
          <Button href="/plans" variant="outline" size="sm">
            Plans & pricing
          </Button>
          <Button href="/studio" variant="outline" size="sm">
            Studio dashboard
          </Button>
          <Button href="/profile" variant="outline" size="sm">
            Account settings
          </Button>
        </div>
      </div>
    </section>
  );
}
