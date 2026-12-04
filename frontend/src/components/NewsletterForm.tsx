"use client";

import { useState } from "react";
import Icon from "@/components/Icon";
import { backendUrl } from "@/lib/auth-client";

type Status = { kind: "idle" | "loading" | "success" | "error"; message?: string };

export default function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setStatus({ kind: "error", message: "Please enter a valid email address." });
      return;
    }
    setStatus({ kind: "loading" });
    try {
      const response = await fetch(`${backendUrl}/api/newsletter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!response.ok || payload.ok === false) {
        setStatus({ kind: "error", message: payload.message ?? "Subscription failed. Please try again." });
        return;
      }
      setStatus({ kind: "success", message: payload.message ?? "You're subscribed." });
      setEmail("");
    } catch {
      setStatus({ kind: "error", message: "We couldn't reach PixGallery. Please try again shortly." });
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full">
      <div className="flex items-end gap-4 border-b border-ink/70 focus-within:border-ink">
        <label htmlFor="newsletter-email" className="sr-only">
          Email address
        </label>
        <input
          id="newsletter-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (status.kind === "error") setStatus({ kind: "idle" });
          }}
          placeholder="Your email address"
          aria-invalid={status.kind === "error"}
          aria-describedby="newsletter-status"
          className="min-w-0 flex-1 bg-transparent focus-visible:outline-none py-4 font-display text-2xl outline-none placeholder:text-ink/35 md:text-3xl"
        />
        <button
          type="submit"
          disabled={status.kind === "loading"}
          className="group mb-3 flex shrink-0 items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] transition-colors hover:text-bronze disabled:opacity-50"
        >
          {status.kind === "loading" ? "Subscribing…" : "Subscribe"}
          <Icon name="arrowRight" size={16} className="transition-transform duration-500 group-hover:translate-x-1" />
        </button>
      </div>
      <p
        id="newsletter-status"
        role="status"
        className={`mt-4 min-h-5 text-sm ${status.kind === "error" ? "text-[#a1392b]" : status.kind === "success" ? "text-[#3f6b4a]" : "text-muted"}`}
      >
        {status.message ?? "One considered letter a month. Unsubscribe anytime."}
      </p>
    </form>
  );
}
