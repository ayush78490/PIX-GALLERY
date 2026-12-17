"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Button from "@/components/Button";
import Container from "@/components/Container";
import Loader from "@/components/Loader";
import Icon, { type IconName } from "@/components/Icon";
import PageHeader from "@/components/PageHeader";
import { authFetch, getSession, type AuthSession } from "@/lib/auth-client";
import { formatDate, timeAgo } from "@/lib/format";

type ApiNotification = {
  id: string;
  type: string;
  payload?: string | null;
  readAt?: string | null;
  createdAt: string;
};

type Payload = Record<string, string | null | undefined>;

function parse(payload?: string | null): Payload {
  if (!payload) return {};
  try {
    const value = JSON.parse(payload) as unknown;
    return value && typeof value === "object" ? (value as Payload) : { message: String(value) };
  } catch {
    return { message: payload };
  }
}

function packageLabel(tier?: string | null) {
  if (!tier) return "";
  return tier === "custom" ? "Custom booking" : `${tier.charAt(0).toUpperCase()}${tier.slice(1)} package`;
}

function describe(notification: ApiNotification): {
  icon: IconName;
  title: string;
  body: string;
  details?: [string, string][];
  action?: { href: string; label: string };
} {
  const data = parse(notification.payload);
  switch (notification.type) {
    case "booking_request":
      return {
        icon: "calendar",
        title: `New booking request${data.contactName ? ` from ${data.contactName}` : ""}`,
        body: data.message ?? "A client has requested a booking.",
        details: [
          ["Occasion", data.eventType ?? ""],
          ["Date", formatDate(data.scheduledStart)],
          ["Location", data.location ?? ""],
          ["Package", packageLabel(data.planTier)],
          [data.planTier === "custom" ? "Client budget" : "Price", data.price ?? ""],
          ["Wants", data.deliverables ?? ""],
          ["Budget", data.budget ?? ""],
          ["Email", data.contactEmail ?? ""],
          ["Phone", data.contactPhone ?? ""],
        ].filter(([, value]) => value) as [string, string][],
      };
    case "org_invite":
      return {
        icon: "user",
        title: `${data.orgName ?? "An event company"} invited you to their team`,
        body: [data.roleTitle ? `Role: ${data.roleTitle}` : null, data.message ?? null, "Accept or decline from your dashboard."]
          .filter(Boolean)
          .join("\n"),
      };
    case "booking_sent":
      return {
        icon: "check",
        title: `Booking request sent${data.photographerName ? ` to ${data.photographerName}` : ""}`,
        body: `${data.eventType ?? "Your request"}${data.scheduledStart ? ` · ${formatDate(data.scheduledStart)}` : ""}${
          data.planTier ? ` · ${packageLabel(data.planTier)}${data.price ? ` ${data.price}` : ""}` : ""
        }. You'll hear back by email.`,
      };
    case "event_assignment":
      return {
        icon: "flag",
        title: data.title ?? `You were added to ${data.eventTitle ?? "an event"}`,
        body: "After the event, paste the Google Drive folder with your photos. The planner gets it and it goes into the client's library.",
        action: { href: "/studio#assignments", label: "Open your assignments" },
      };
    case "event_delivery":
      return {
        icon: "images",
        title: data.title ?? `${data.crewName ?? "A crew member"} delivered photos`,
        body: data.eventTitle ? `Their Drive folder is now on ${data.eventTitle} and in its client library, if you've shared it.` : "",
        action: data.eventId ? { href: `/planner/events/${data.eventId}#crew`, label: "View deliveries" } : undefined,
      };
    default:
      return {
        icon: "bell",
        title: (data.title ?? notification.type.replace(/[_-]+/g, " ")).replace(/^\w/, (c) => c.toUpperCase()),
        body: data.message ?? data.detail ?? "",
      };
  }
}

export default function NotificationsPage() {
  const [session, setSession] = useState<AuthSession | null | undefined>(undefined);
  const [items, setItems] = useState<ApiNotification[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [marking, setMarking] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const response = await authFetch("/api/notifications");
      const payload = (await response.json()) as { data?: ApiNotification[] };
      setItems(payload.data ?? []);
    } catch {
      setError("We couldn't load your notifications.");
      setItems([]);
    }
  }, []);

  useEffect(() => {
    getSession()
      .then((current) => {
        setSession(current);
        if (current?.user) void load();
      })
      .catch(() => setSession(null));
  }, [load]);

  async function markAllRead() {
    setMarking(true);
    try {
      const response = await authFetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (response.ok) {
        const now = new Date().toISOString();
        setItems((prev) => prev?.map((n) => ({ ...n, readAt: n.readAt ?? now })) ?? prev);
        window.dispatchEvent(new Event("pixgallery-notifications-changed"));
      } else {
        setError("Couldn't update notifications. Please try again.");
      }
    } finally {
      setMarking(false);
    }
  }

  const unread = items?.filter((n) => !n.readAt).length ?? 0;

  return (
    <main className="flex-1 pb-28">
      <Container size="narrow" className="pt-16 md:pt-24">
        <PageHeader
          eyebrow="Updates"
          title="Notifications"
          description="Booking requests, gallery updates and account notices."
          actions={
            session?.user && unread > 0 ? (
              <Button variant="outline" size="sm" onClick={() => void markAllRead()} disabled={marking}>
                {marking ? "Updating…" : `Mark ${unread} as read`}
              </Button>
            ) : null
          }
        />

        {session === undefined || (session?.user && items === null) ? (
          <Loader label="Loading notifications" />
        ) : !session?.user ? (
          <div className="border-y border-ink/10 py-16 text-center">
            <Icon name="bell" size={30} className="mx-auto text-muted" />
            <p className="mt-6 font-display text-3xl">Sign in to see your notifications.</p>
            <div className="mt-8 flex justify-center gap-3">
              <Button href="/auth/login">Sign in</Button>
              <Button href="/auth/register" variant="outline">
                Create account
              </Button>
            </div>
          </div>
        ) : (
          <>
            {error ? (
              <p role="alert" className="mb-6 text-sm text-[#a1392b]">
                {error}
              </p>
            ) : null}
            {items && items.length === 0 ? (
              <div className="border-y border-ink/10 py-16 text-center">
                <p className="font-display text-3xl">You&apos;re all caught up.</p>
                <p className="mt-3 text-sm text-muted">Booking requests and gallery updates will appear here.</p>
                <Link href="/discover" className="mt-6 inline-block text-sm underline underline-offset-4">
                  Discover photographers
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-ink/10 border-y border-ink/10">
                {items?.map((notification) => {
                  const view = describe(notification);
                  return (
                    <li key={notification.id} className="grid grid-cols-[2.75rem_1fr] gap-5 py-7">
                      <span
                        className={`flex h-11 w-11 items-center justify-center rounded-full border ${
                          notification.readAt ? "border-ink/15 text-muted" : "border-ink bg-ink text-ivory"
                        }`}
                      >
                        <Icon name={view.icon} size={18} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                          <h2 className="font-display text-2xl leading-tight">
                            {view.title}
                            {!notification.readAt ? <span className="sr-only"> (unread)</span> : null}
                          </h2>
                          <time dateTime={notification.createdAt} className="eyebrow text-muted">
                            {timeAgo(notification.createdAt)}
                          </time>
                        </div>
                        {view.body ? <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink/75">{view.body}</p> : null}
                        {view.details && view.details.length > 0 ? (
                          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
                            {view.details.map(([label, value]) => (
                              <div key={label}>
                                <dt className="eyebrow text-muted">{label}</dt>
                                <dd className="mt-1 break-words">
                                  {label === "Email" ? (
                                    <a href={`mailto:${value}`} className="underline underline-offset-4">
                                      {value}
                                    </a>
                                  ) : (
                                    value
                                  )}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        ) : null}
                        {view.action ? (
                          <Link href={view.action.href} className="mt-4 inline-flex items-center gap-1.5 text-sm underline underline-offset-4 hover:text-bronze">
                            {view.action.label} <Icon name="arrowRight" size={14} />
                          </Link>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </Container>
    </main>
  );
}
