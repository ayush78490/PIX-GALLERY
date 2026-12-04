"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Button from "@/components/Button";
import { fetchEvents, type ApiEvent } from "@/lib/api";
import { getSession, type AuthSession } from "@/lib/auth-client";
import { formatDate } from "@/lib/format";

/** The signed-in photographer's own events, including private and unlisted ones. */
export default function MyEvents() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [events, setEvents] = useState<ApiEvent[] | null>(null);

  useEffect(() => {
    getSession()
      .then(async (current) => {
        setSession(current);
        const userId = current?.user?.id;
        if (userId) {
          const all = await fetchEvents();
          setEvents(all.filter((event) => event.ownerUserId === userId));
        }
      })
      .catch(() => setSession(null));
  }, []);

  if (!session?.user || session.user.role !== "photographer") {
    return null;
  }

  return (
    <section aria-labelledby="my-events-title" className="mb-20 border border-ink/10 bg-stone/60 p-6 md:p-10">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow text-bronze">Your studio</p>
          <h2 id="my-events-title" className="mt-3 font-display text-3xl">
            Your <span className="serif-italic">events</span>
          </h2>
        </div>
        <Button href="/events/new" size="sm">
          New event
        </Button>
      </div>
      {events === null ? (
        <div className="mt-8 space-y-3" aria-busy="true">
          <div className="skeleton h-12" />
          <div className="skeleton h-12" />
        </div>
      ) : events.length === 0 ? (
        <p className="mt-8 text-sm text-muted">You haven&apos;t created an event yet. Connect a Google Drive folder to publish your first gallery.</p>
      ) : (
        <ul className="mt-8 divide-y divide-ink/10 border-y border-ink/10">
          {events.map((event) => (
            <li key={event.id}>
              <Link href={`/events/${event.id}`} className="group flex flex-wrap items-center justify-between gap-4 py-4">
                <span className="font-display text-xl group-hover:text-bronze">{event.title}</span>
                <span className="flex items-center gap-4 text-xs uppercase tracking-[0.16em] text-muted">
                  <span>{formatDate(event.eventDate, "short") || "No date"}</span>
                  <span className="border border-ink/15 px-2 py-1">{event.visibility ?? "private"}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
