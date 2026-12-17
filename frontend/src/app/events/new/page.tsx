"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Button from "@/components/Button";
import Container from "@/components/Container";
import DrivePhotoPicker, { type PickablePhoto } from "@/components/DrivePhotoPicker";
import FadeImage from "@/components/FadeImage";
import Loader from "@/components/Loader";
import Icon from "@/components/Icon";
import { authFetch, getSession, type AuthSession } from "@/lib/auth-client";
import { driveImage, parseDriveFolderId } from "@/lib/images";

const VISIBILITY = [
  { value: "private", label: "Private", hint: "Only you can open it" },
  { value: "unlisted", label: "Unlisted", hint: "Anyone with the link" },
  { value: "public", label: "Public", hint: "Listed in Collections" },
];

type Errors = Partial<Record<"title" | "drive" | "form", string>>;

/** Result of checking a Drive folder, keyed by folder so a stale result is never shown for a new link. */
type FolderPreview = { folderId: string; photos: PickablePhoto[] | null; error: string | null };

export default function NewEventPage() {
  const router = useRouter();
  const [session, setSession] = useState<AuthSession | null | undefined>(undefined);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [drive, setDrive] = useState("");
  const [visibility, setVisibility] = useState("unlisted");
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [preview, setPreview] = useState<FolderPreview | null>(null);
  const [cover, setCover] = useState<{ folderId: string; fileId: string | null } | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const closePicker = useCallback(() => setPickerOpen(false), []);

  useEffect(() => {
    getSession()
      .then(setSession)
      .catch(() => setSession(null));
  }, []);

  const driveId = parseDriveFolderId(drive);
  const folderPreview = preview && preview.folderId === driveId ? preview : null;
  const checkingFolder = Boolean(driveId) && !folderPreview;
  const coverId = cover && cover.folderId === driveId ? cover.fileId : null;
  const folderPhotos = folderPreview?.photos ?? null;
  const coverThumb = coverId ?? folderPhotos?.[0]?.id ?? null;

  // Check the pasted folder (debounced) so the photographer sees it works and can pick a cover.
  useEffect(() => {
    if (!driveId || !session?.user) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const response = await authFetch(`/api/drive/preview?folder=${encodeURIComponent(driveId)}`);
        const payload = (await response.json()) as { ok?: boolean; message?: string; data?: { images: PickablePhoto[] } };
        if (!active) return;
        setPreview(
          response.ok && payload.data
            ? { folderId: driveId, photos: payload.data.images, error: null }
            : { folderId: driveId, photos: null, error: payload.message || "Couldn't read that Drive folder." },
        );
      } catch {
        if (active) setPreview({ folderId: driveId, photos: null, error: "Couldn't reach Google Drive." });
      }
    }, 500);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [driveId, session?.user]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: Errors = {};
    if (!title.trim()) next.title = "Give your event a title.";
    if (drive.trim() && !driveId) next.drive = "That doesn't look like a Google Drive folder link.";
    setErrors(next);
    if (Object.keys(next).length > 0 || !session?.user?.id) return;

    setSubmitting(true);
    try {
      const eventResponse = await authFetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          eventDate: date || null,
          location: location.trim() || null,
          visibility,
          driveFolderId: driveId || null,
          coverDriveFileId: coverId,
          ownerUserId: session.user.id,
        }),
      });
      const eventPayload = (await eventResponse.json()) as { ok?: boolean; message?: string; data?: { id: string } };
      if (!eventResponse.ok || !eventPayload.data?.id) {
        setErrors({ form: eventPayload.message ?? "Couldn't create the event." });
        return;
      }

      const galleryResponse = await authFetch("/api/galleries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: eventPayload.data.id,
          title: title.trim(),
          isPublic: visibility !== "private",
          driveFolderId: driveId || null,
        }),
      });
      if (!galleryResponse.ok) {
        // The event exists; the gallery can be retried from the event page.
        router.push(`/events/${eventPayload.data.id}`);
        return;
      }

      router.push(`/events/${eventPayload.data.id}`);
    } catch {
      setErrors({ form: "We couldn't reach PixGallery. Please try again." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex-1 pb-28">
      <Container className="pt-16 md:pt-24">
        <div className="grid gap-16 lg:grid-cols-12">
          <header className="lg:col-span-4">
            <p className="eyebrow text-bronze">New project</p>
            <h1 className="display-lg mt-6">
              Create an <span className="serif-italic">event.</span>
            </h1>
            <p className="mt-6 max-w-sm text-muted">
              Add the details, choose who can see it and connect the Google Drive folder that holds the photographs.
            </p>
            <ol className="mt-12 space-y-5 border-t border-ink/10 pt-8 text-sm">
              {["Describe the event", "Paste your Drive folder link", "Choose visibility", "Share the gallery"].map((step, i) => (
                <li key={step} className="flex items-center gap-4">
                  <span className="tabular flex h-7 w-7 items-center justify-center rounded-full border border-ink/20 text-xs">{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
          </header>

          <div className="lg:col-span-7 lg:col-start-6">
            {session === undefined ? (
              <Loader />
            ) : !session?.user ? (
              <div className="border-y border-ink/10 py-14">
                <p className="font-display text-3xl">Sign in to create an event.</p>
                <p className="mt-3 text-sm text-muted">Events and galleries belong to photographer accounts.</p>
                <div className="mt-8 flex gap-3">
                  <Button href="/auth/login">Sign in</Button>
                  <Button href="/auth/register?role=photographer" variant="outline">
                    Join as photographer
                  </Button>
                </div>
              </div>
            ) : (
              <form className="grid gap-12" onSubmit={handleSubmit} noValidate>
                <div>
                  <label htmlFor="event-title" className="field-label">
                    Event title
                  </label>
                  <input
                    id="event-title"
                    className="field font-display !text-3xl"
                    placeholder="The Metropolitan Gala"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    aria-invalid={Boolean(errors.title)}
                    aria-describedby={errors.title ? "event-title-error" : undefined}
                    required
                  />
                  {errors.title ? (
                    <p id="event-title-error" className="mt-2 text-sm text-[#a1392b]">
                      {errors.title}
                    </p>
                  ) : null}
                </div>

                <div className="grid gap-12 md:grid-cols-2">
                  <div>
                    <label htmlFor="event-date" className="field-label">
                      Date
                    </label>
                    <input id="event-date" className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="event-location" className="field-label">
                      Location
                    </label>
                    <input id="event-location" className="field" placeholder="New York City" value={location} onChange={(e) => setLocation(e.target.value)} />
                  </div>
                </div>

                <div>
                  <label htmlFor="event-description" className="field-label">
                    Description
                  </label>
                  <textarea
                    id="event-description"
                    className="field resize-y"
                    rows={3}
                    placeholder="A sentence or two that sets the scene."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                <div>
                  <label htmlFor="event-drive" className="field-label">
                    Google Drive folder
                  </label>
                  <input
                    id="event-drive"
                    className="field"
                    placeholder="https://drive.google.com/drive/folders/…"
                    value={drive}
                    onChange={(e) => setDrive(e.target.value)}
                    aria-invalid={Boolean(errors.drive)}
                    aria-describedby="event-drive-help"
                  />
                  <p id="event-drive-help" className={`mt-2 flex items-center gap-2 text-sm ${errors.drive ? "text-[#a1392b]" : "text-muted"}`}>
                    {errors.drive ? (
                      errors.drive
                    ) : checkingFolder ? (
                      "Checking the folder…"
                    ) : folderPreview?.error ? (
                      <span className="text-[#a1392b]">{folderPreview.error}</span>
                    ) : folderPhotos ? (
                      <>
                        <Icon name="check" size={14} className="text-[#3f6b4a]" />
                        <span className="tabular">{folderPhotos.length}</span> {folderPhotos.length === 1 ? "photo" : "photos"} found
                      </>
                    ) : (
                      "Optional — you can connect a folder later."
                    )}
                  </p>
                </div>

                {folderPhotos && folderPhotos.length > 0 ? (
                  <div>
                    <p className="field-label">Cover photo</p>
                    <div className="mt-4 flex items-center gap-5">
                      <button
                        type="button"
                        onClick={() => setPickerOpen(true)}
                        className="group relative aspect-[3/2] w-36 shrink-0 overflow-hidden bg-stone"
                        aria-label="Choose cover photo"
                      >
                        {coverThumb ? <FadeImage key={coverThumb} src={driveImage(coverThumb, 480)} alt="" sizes="144px" imgClassName="img-zoom" /> : null}
                      </button>
                      <div>
                        <p className="text-sm">{coverId ? "Your chosen photo" : "Automatic — the first photo in the folder"}</p>
                        <button
                          type="button"
                          onClick={() => setPickerOpen(true)}
                          className="mt-2 inline-flex border-b border-ink pb-0.5 text-sm hover:text-bronze"
                        >
                          {coverId ? "Change cover" : "Choose cover"}
                        </button>
                      </div>
                    </div>
                    <DrivePhotoPicker
                      open={pickerOpen}
                      onClose={closePicker}
                      photos={folderPhotos}
                      initialSelected={coverId}
                      onSave={async (fileId) => {
                        setCover({ folderId: driveId, fileId });
                        setPickerOpen(false);
                        return null;
                      }}
                      eyebrow="Event cover"
                      title={
                        <>
                          Choose the <span className="serif-italic">cover</span>
                        </>
                      }
                      previewAspect="aspect-[16/9] md:aspect-[21/9]"
                      saveLabel="Use as cover"
                    />
                  </div>
                ) : null}

                <fieldset>
                  <legend className="field-label">Visibility</legend>
                  <div className="mt-4 grid gap-2 sm:grid-cols-3">
                    {VISIBILITY.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={visibility === option.value}
                        onClick={() => setVisibility(option.value)}
                        className={`border px-4 py-3 text-left transition-colors duration-300 ${
                          visibility === option.value ? "border-ink bg-ink text-ivory" : "border-ink/15 hover:border-ink"
                        }`}
                      >
                        <span className="block text-sm">{option.label}</span>
                        <span className={`block text-xs ${visibility === option.value ? "text-ivory/60" : "text-muted"}`}>{option.hint}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>

                {errors.form ? (
                  <p role="alert" className="border-l-2 border-[#a1392b] bg-[#a1392b]/5 px-4 py-3 text-sm text-[#a1392b]">
                    {errors.form}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center gap-6 border-t border-ink/10 pt-8">
                  <Button type="submit" size="lg" disabled={submitting}>
                    {submitting ? "Creating…" : "Create event"}
                  </Button>
                  <Link href="/events" className="text-sm text-muted hover:text-ink">
                    Cancel
                  </Link>
                </div>
              </form>
            )}
          </div>
        </div>
      </Container>
    </main>
  );
}
