"use client";

import { useEffect, useState } from "react";
import Button from "@/components/Button";
import Icon from "@/components/Icon";
import { authFetch, getSession } from "@/lib/auth-client";
import { timeAgo } from "@/lib/format";

type EventOwnerPanelProps = {
  eventId: string;
  ownerUserId: string;
  visibility: string;
  driveFolderId?: string | null;
  galleryPath: string;
};

const VISIBILITY = [
  { value: "private", label: "Private", hint: "Only you" },
  { value: "unlisted", label: "Unlisted", hint: "Anyone with the link" },
  { value: "public", label: "Public", hint: "Listed in Collections" },
];

export default function EventOwnerPanel({ eventId, ownerUserId, visibility, driveFolderId, galleryPath }: EventOwnerPanelProps) {
  const [userId, setUserId] = useState<string | null>(null);
  const [current, setCurrent] = useState(visibility);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSynced, setLastSynced] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    getSession()
      .then((session) => setUserId(session?.user?.id ?? null))
      .catch(() => setUserId(null));
  }, []);

  if (!userId || userId !== ownerUserId) {
    return null;
  }

  async function changeVisibility(value: string) {
    if (value === current) return;
    setSaving(true);
    setMessage(null);
    try {
      const response = await authFetch(`/api/events/${eventId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visibility: value }),
      });
      if (!response.ok) throw new Error();
      setCurrent(value);
      setMessage({ kind: "ok", text: `Visibility set to ${value}.` });
    } catch {
      setMessage({ kind: "error", text: "Couldn't update visibility." });
    } finally {
      setSaving(false);
    }
  }

  async function triggerSync() {
    setSyncing(true);
    setMessage(null);
    try {
      const response = await authFetch("/api/drive/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const payload = (await response.json()) as { ok?: boolean; data?: { lastSyncedAt?: string } };
      if (!response.ok || payload.ok === false) throw new Error();
      setLastSynced(payload.data?.lastSyncedAt ?? new Date().toISOString());
      setMessage({ kind: "ok", text: "Drive sync requested." });
    } catch {
      setMessage({ kind: "error", text: "Drive sync failed. Please try again." });
    } finally {
      setSyncing(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(new URL(galleryPath, window.location.origin).toString());
      setMessage({ kind: "ok", text: "Gallery link copied." });
    } catch {
      setMessage({ kind: "error", text: "Couldn't copy the link." });
    }
  }

  return (
    <section aria-labelledby="manage-title" className="border border-ink/10 bg-stone/60 p-6 md:p-10">
      <p className="eyebrow text-bronze">Owner only</p>
      <h2 id="manage-title" className="mt-3 font-display text-3xl">
        Manage <span className="serif-italic">event</span>
      </h2>

      <fieldset className="mt-8">
        <legend className="field-label">Visibility</legend>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {VISIBILITY.map((option) => (
            <button
              key={option.value}
              type="button"
              disabled={saving}
              aria-pressed={current === option.value}
              onClick={() => void changeVisibility(option.value)}
              className={`border px-4 py-3 text-left transition-colors duration-300 disabled:opacity-60 ${
                current === option.value ? "border-ink bg-ink text-ivory" : "border-ink/15 hover:border-ink"
              }`}
            >
              <span className="block text-sm">{option.label}</span>
              <span className={`block text-xs ${current === option.value ? "text-ivory/60" : "text-muted"}`}>{option.hint}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-10 grid gap-6 border-t border-ink/10 pt-8 sm:grid-cols-2">
        <div>
          <p className="field-label">Google Drive folder</p>
          {driveFolderId ? (
            <a
              href={`https://drive.google.com/drive/folders/${encodeURIComponent(driveFolderId)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-2 break-all text-sm underline underline-offset-4"
            >
              Open in Drive <Icon name="arrowUpRight" size={14} />
            </a>
          ) : (
            <p className="mt-3 text-sm text-muted">No folder connected.</p>
          )}
          {lastSynced ? <p className="mt-2 text-xs text-muted">Last sync requested {timeAgo(lastSynced)}</p> : null}
        </div>
        <div className="flex flex-wrap items-start gap-3 sm:justify-end">
          <Button variant="outline" size="sm" onClick={() => void triggerSync()} disabled={syncing}>
            <Icon name="refresh" size={14} className={syncing ? "animate-spin" : ""} /> {syncing ? "Syncing…" : "Sync Drive"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => void copyLink()}>
            <Icon name="link" size={14} /> Copy link
          </Button>
        </div>
      </div>

      <p role="status" className={`mt-6 min-h-5 text-sm ${message?.kind === "error" ? "text-[#a1392b]" : "text-[#3f6b4a]"}`}>
        {message?.text}
      </p>
    </section>
  );
}
