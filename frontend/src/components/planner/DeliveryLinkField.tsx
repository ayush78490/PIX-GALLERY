"use client";

import { useState, type FormEvent } from "react";
import Icon from "@/components/Icon";
import { parseDriveFolderId } from "@/lib/images";

type SaveResult = { error?: string; imageCount?: number | null };

type DeliveryLinkFieldProps = {
  id: string;
  /** Accessible label, e.g. "Drive link for Asha (assistant)". */
  label: string;
  link: string | null;
  submittedAt: string | null;
  /** Saves the link ("" clears it). */
  onSave: (link: string) => Promise<SaveResult>;
  compact?: boolean;
};

/**
 * The delivery slot of one crew member: empty until they paste the public
 * Google Drive folder holding their photos. The server checks the folder can
 * be opened before saving.
 */
export default function DeliveryLinkField({ id, label, link, submittedAt, onSave, compact = false }: DeliveryLinkFieldProps) {
  const [editing, setEditing] = useState(!link);
  const [value, setValue] = useState(link ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const looksValid = !value.trim() || Boolean(parseDriveFolderId(value));

  async function save(next: string) {
    setBusy(true);
    setError(null);
    setSaved(null);
    const result = await onSave(next).catch(() => ({ error: "Couldn't save the link. Please try again." }) as SaveResult);
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (next) {
      setSaved(result.imageCount ? `Saved · ${result.imageCount} photo${result.imageCount === 1 ? "" : "s"} found` : "Saved");
      setEditing(false);
    } else {
      setValue("");
      setEditing(true);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!value.trim() || !looksValid) return;
    void save(value.trim());
  }

  if (link && !editing) {
    return (
      <div className={compact ? "" : "mt-1"}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          <span className="inline-flex items-center gap-1 text-[#24533a]">
            <Icon name="check" size={14} /> Photos delivered
            {submittedAt ? <span className="text-muted">· {new Date(submittedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span> : null}
          </span>
          <a href={link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-bronze">
            Open in Drive <Icon name="arrowUpRight" size={12} />
          </a>
          <button type="button" className="underline underline-offset-4 hover:text-bronze" onClick={() => setEditing(true)}>
            Change
          </button>
          <button type="button" className="text-muted underline underline-offset-4 hover:text-[#a1392b]" disabled={busy} onClick={() => void save("")}>
            Remove link
          </button>
        </div>
        {saved ? (
          <p role="status" className="mt-1 text-xs text-muted">
            {saved}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="mt-1 text-xs text-[#a1392b]">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className={compact ? "" : "mt-1"}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          className="min-w-0 flex-1 border border-ink/15 bg-ivory px-3 py-2 text-sm placeholder:text-[#9a9893] focus:border-ink focus:outline-none"
          placeholder="Paste the Google Drive folder link"
          inputMode="url"
          value={value}
          aria-invalid={!looksValid}
          aria-describedby={`${id}-hint`}
          onChange={(e) => {
            setValue(e.target.value);
            setError(null);
          }}
        />
        <button
          type="submit"
          disabled={busy || !value.trim() || !looksValid}
          className="shrink-0 bg-ink px-4 text-[0.6875rem] font-semibold uppercase tracking-[0.18em] text-ivory transition-colors hover:bg-black disabled:opacity-40"
        >
          {busy ? "Checking…" : "Save"}
        </button>
        {link ? (
          <button
            type="button"
            className="shrink-0 px-2 text-xs text-muted underline underline-offset-4"
            onClick={() => {
              setValue(link);
              setEditing(false);
              setError(null);
            }}
          >
            Cancel
          </button>
        ) : null}
      </div>
      <p id={`${id}-hint`} className={`mt-1 text-xs ${error || !looksValid ? "text-[#a1392b]" : "text-muted"}`} role={error ? "alert" : undefined}>
        {error ?? (!looksValid ? "That isn't a Drive folder link. It should contain /folders/." : "Share the folder as “Anyone with the link”.")}
      </p>
    </form>
  );
}
