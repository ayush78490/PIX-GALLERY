"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Button from "@/components/Button";
import Container from "@/components/Container";
import Loader from "@/components/Loader";
import Icon from "@/components/Icon";
import { authFetch, getSession, type AuthSession } from "@/lib/auth-client";
import { parseDriveFolderId } from "@/lib/images";

const VISIBILITY = [
  { value: "private", label: "Private", hint: "Only you can open it" },
  { value: "unlisted", label: "Unlisted", hint: "Anyone with the link" },
  { value: "public", label: "Public", hint: "Listed in Collections" },
];

type Errors = Partial<Record<"title" | "drive" | "form", string>>;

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

  useEffect(() => {
    getSession()
      .then(setSession)
      .catch(() => setSession(null));
  }, []);

  const driveId = parseDriveFolderId(drive);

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
                    ) : driveId ? (
                      <>
                        <Icon name="check" size={14} className="text-[#3f6b4a]" /> Folder <span className="tabular truncate">{driveId}</span>
                      </>
                    ) : (
                      "Optional — you can connect a folder later."
                    )}
                  </p>
                </div>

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
