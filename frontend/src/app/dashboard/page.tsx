"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Button from "@/components/Button";
import Container from "@/components/Container";
import Loader from "@/components/Loader";
import SideNav from "@/components/SideNav";
import StatCard from "@/components/StatCard";
import TeamInvites from "@/components/TeamInvites";
import { fetchEvents, type ApiEvent } from "@/lib/api";
import { authFetch, getSession, type AuthSession } from "@/lib/auth-client";
import { dashboardFor } from "@/lib/roles";
import { formatDate } from "@/lib/format";
import { TIER_LABEL, formatInr, type PlanTier } from "@/lib/plans";

const dashboardLinks = [
  { href: "/dashboard", label: "Overview" },
  { href: "/events", label: "Events" },
  { href: "/events/new", label: "New event" },
  { href: "/plans", label: "Plans & pricing" },
  { href: "/notifications", label: "Notifications" },
  { href: "/profile", label: "Profile" },
];

type ApiBooking = {
  id: string;
  status: string;
  scheduledStart?: string | null;
  createdAt: string;
  photographerUserId: string;
  clientUserId?: string | null;
  planTier?: string | null;
  priceInr?: number | null;
  photographer?: { name?: string | null } | null;
  client?: { name?: string | null; email?: string | null } | null;
  event?: { title?: string | null } | null;
};

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

export default function DashboardPage() {
  const [session, setSession] = useState<AuthSession | null | undefined>(undefined);
  const [events, setEvents] = useState<ApiEvent[]>([]);
  const [bookings, setBookings] = useState<ApiBooking[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    getSession()
      .then(async (current) => {
        // Photographers and event planners have their own dashboards.
        const roleHome = dashboardFor(current?.user?.role);
        if (roleHome) {
          router.replace(roleHome);
          return;
        }
        setSession(current);
        const userId = current?.user?.id;
        if (!userId) return;
        const [allEvents, bookingsResponse, notificationsResponse] = await Promise.all([
          fetchEvents(),
          authFetch("/api/bookings").catch(() => null),
          authFetch("/api/notifications").catch(() => null),
        ]);
        setEvents(allEvents.filter((e) => e.ownerUserId === userId));
        if (bookingsResponse?.ok) {
          const payload = (await bookingsResponse.json()) as { data?: ApiBooking[] };
          setBookings((payload.data ?? []).filter((b) => b.photographerUserId === userId || b.clientUserId === userId));
        }
        if (notificationsResponse?.ok) {
          const payload = (await notificationsResponse.json()) as { data?: { readAt?: string | null }[] };
          setUnread((payload.data ?? []).filter((n) => !n.readAt).length);
        }
      })
      .catch(() => setSession(null))
      .finally(() => setLoading(false));
  }, [router]);

  const user = session?.user;
  const isOrganization = user?.role === "organization";
  // Photographers and event companies both publish event galleries.
  const isPhotographer = user?.role === "photographer" || isOrganization;
  const userId = user?.id;
  const received = bookings.filter((b) => b.photographerUserId === userId);
  const sent = bookings.filter((b) => b.clientUserId === userId);
  const upcoming = events.filter((e) => e.eventDate && new Date(e.eventDate) >= new Date());

  return (
    <main className="flex-1 pb-28">
      <Container className="pt-16 md:pt-24">
        <div className="grid gap-12 lg:grid-cols-[200px_1fr] lg:gap-16">
          <SideNav title="Studio" links={dashboardLinks} footer="PixGallery studio" />

          <div>
            {session === undefined || loading ? (
              <Loader label="Loading your studio" />
            ) : !user ? (
              <div className="border-y border-ink/10 py-16">
                <p className="font-display text-4xl">Sign in to open your studio.</p>
                <div className="mt-8 flex gap-3">
                  <Button href="/auth/login">Sign in</Button>
                  <Button href="/auth/register?role=photographer" variant="outline">
                    Join as photographer
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <header className="flex flex-col gap-8 border-b border-ink/10 pb-12 md:flex-row md:items-end md:justify-between">
                  <div>
                    <p className="eyebrow text-bronze">Overview</p>
                    <h1 className="display-md mt-5">
                      {greeting()}, <span className="serif-italic">{user.name?.split(" ")[0] ?? "there"}.</span>
                    </h1>
                  </div>
                  {isOrganization ? (
                    <div className="flex flex-wrap gap-3">
                      <Button href="/workspace">Open workspace</Button>
                      <Button href="/events/new" variant="outline">
                        Create event
                      </Button>
                    </div>
                  ) : isPhotographer ? (
                    <Button href="/events/new">Create event</Button>
                  ) : (
                    <Button href="/bookings">Book a photographer</Button>
                  )}
                </header>

                <section aria-label="At a glance" className="mt-12 grid grid-cols-2 gap-8 md:grid-cols-4">
                  {isPhotographer ? (
                    <>
                      <StatCard label="Events" value={String(events.length).padStart(2, "0")} />
                      <StatCard label="Upcoming" value={String(upcoming.length).padStart(2, "0")} />
                      <StatCard label="Booking requests" value={String(received.length).padStart(2, "0")} accent={received.length ? "positive" : "neutral"} />
                    </>
                  ) : (
                    <StatCard label="Requests sent" value={String(sent.length).padStart(2, "0")} />
                  )}
                  <StatCard label="Unread" value={String(unread).padStart(2, "0")} accent={unread ? "warning" : "neutral"} />
                </section>

                {isPhotographer ? (
                  <section aria-labelledby="dash-events" className="mt-20">
                    <div className="flex items-end justify-between gap-6">
                      <h2 id="dash-events" className="font-display text-3xl">
                        Your <span className="serif-italic">events</span>
                      </h2>
                      <Link href="/events" className="text-sm text-muted hover:text-ink">
                        View all
                      </Link>
                    </div>
                    {events.length === 0 ? (
                      <p className="mt-6 text-sm text-muted">
                        No events yet.{" "}
                        <Link href="/events/new" className="text-ink underline underline-offset-4">
                          Create your first gallery
                        </Link>
                        .
                      </p>
                    ) : (
                      <ul className="mt-6 divide-y divide-ink/10 border-y border-ink/10">
                        {events.slice(0, 6).map((event) => (
                          <li key={event.id}>
                            <Link href={`/events/${event.id}`} className="group flex flex-wrap items-center justify-between gap-4 py-4">
                              <span className="font-display text-xl group-hover:text-bronze">{event.title}</span>
                              <span className="flex items-center gap-4 text-xs uppercase tracking-[0.16em] text-muted">
                                {formatDate(event.eventDate, "short") || "No date"}
                                <span className="border border-ink/15 px-2 py-1">{event.visibility}</span>
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                ) : null}

                {user.role === "photographer" ? <TeamInvites /> : null}

                <section aria-labelledby="dash-bookings" className="mt-20">
                  <div className="flex items-end justify-between gap-6">
                    <h2 id="dash-bookings" className="font-display text-3xl">
                      {isPhotographer ? "Booking requests" : "Your requests"}
                    </h2>
                    <Link href="/notifications" className="text-sm text-muted hover:text-ink">
                      Full details
                    </Link>
                  </div>
                  {(isPhotographer ? received : sent).length === 0 ? (
                    <p className="mt-6 text-sm text-muted">Nothing yet.</p>
                  ) : (
                    <ul className="mt-6 divide-y divide-ink/10 border-y border-ink/10">
                      {(isPhotographer ? received : sent).slice(0, 8).map((booking) => (
                        <li key={booking.id} className="flex flex-wrap items-center justify-between gap-4 py-4 text-sm">
                          <span>
                            {isPhotographer
                              ? booking.client?.name ?? booking.client?.email ?? "Guest enquiry"
                              : booking.photographer?.name ?? "Photographer"}
                            {booking.event?.title ? <span className="text-muted"> · {booking.event.title}</span> : null}
                            {booking.planTier ? (
                              <span className="text-muted">
                                {" "}
                                · {booking.planTier === "custom" ? "Custom" : TIER_LABEL[booking.planTier as PlanTier] ?? booking.planTier}
                                {booking.priceInr ? ` ${formatInr(booking.priceInr)}` : ""}
                              </span>
                            ) : null}
                          </span>
                          <span className="flex items-center gap-4 text-xs uppercase tracking-[0.16em] text-muted">
                            {formatDate(booking.scheduledStart ?? booking.createdAt, "short")}
                            <span className="border border-ink/15 px-2 py-1">{booking.status}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </>
            )}
          </div>
        </div>
      </Container>
    </main>
  );
}
