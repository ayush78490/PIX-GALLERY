"use client";

import { useEffect, useState } from "react";
import { authFetch, getSession } from "@/lib/auth-client";

type HirePhotographerButtonProps = {
  photographerUserId?: string | null;
  photographerName: string;
};

/**
 * Shown on a photographer's profile only to event company accounts: invites the
 * photographer to the company's team. Renders nothing for everyone else.
 */
export default function HirePhotographerButton({ photographerUserId, photographerName }: HirePhotographerButtonProps) {
  const [isCompany, setIsCompany] = useState(false);
  const [open, setOpen] = useState(false);
  const [roleTitle, setRoleTitle] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!photographerUserId) return;
    let active = true;
    getSession()
      .then((session) => {
        if (active) setIsCompany(session?.user?.role === "organization");
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [photographerUserId]);

  if (!isCompany || !photographerUserId) return null;

  const firstName = photographerName.split(" ")[0];

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setSending(true);
    setResult(null);
    try {
      const response = await authFetch("/api/organizations/me/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photographerUserId, roleTitle, message }),
      });
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!response.ok || payload.ok === false) {
        setResult({ kind: "error", text: payload.message || "Couldn't send the invite." });
        return;
      }
      setResult({ kind: "ok", text: `Invite sent to ${firstName}.` });
      setOpen(false);
    } catch {
      setResult({ kind: "error", text: "Couldn't send the invite." });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex h-12 items-center gap-3 border border-ivory/50 px-6 text-xs font-semibold uppercase tracking-[0.2em] text-ivory transition-colors duration-500 hover:bg-ivory hover:text-ink"
      >
        Hire for your team
      </button>
      {result && !open ? (
        <p role="status" className={`mt-2 text-xs ${result.kind === "ok" ? "text-[#a8d5a8]" : "text-[#f0a89b]"}`}>
          {result.text}
        </p>
      ) : null}
      {open ? (
        <form
          onSubmit={(e) => void send(e)}
          className="animate-fade absolute right-0 top-full z-20 mt-3 grid w-[min(22rem,calc(100vw-2rem))] gap-4 bg-ivory p-6 text-left text-ink shadow-[0_24px_60px_-20px_rgba(0,0,0,0.45)]"
        >
          <p className="font-display text-2xl">Invite {firstName}</p>
          <div>
            <label htmlFor="hire-role" className="field-label">
              Role on your team
            </label>
            <input id="hire-role" className="field" placeholder="e.g. Second shooter" value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} />
          </div>
          <div>
            <label htmlFor="hire-message" className="field-label">
              Message (optional)
            </label>
            <textarea id="hire-message" className="field min-h-20 resize-y" value={message} onChange={(e) => setMessage(e.target.value)} />
          </div>
          {result?.kind === "error" ? <p className="text-sm text-[#a1392b]">{result.text}</p> : null}
          <button
            type="submit"
            disabled={sending}
            className="h-11 bg-ink text-[0.6875rem] font-semibold uppercase tracking-[0.2em] text-ivory transition-colors hover:bg-black disabled:opacity-60"
          >
            {sending ? "Sending…" : "Send invite"}
          </button>
        </form>
      ) : null}
    </div>
  );
}
