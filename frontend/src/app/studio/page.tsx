"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import Button from "@/components/Button";
import Loader from "@/components/Loader";
import TeamInvites from "@/components/TeamInvites";
import AssignmentsPanel from "@/components/planner/AssignmentsPanel";
import { BarList, ColumnChart } from "@/components/dashboard/Charts";
import DashboardShell, { EmptyState, Kpi, Panel, RangeFilter, type DashLink, type DashNavItem } from "@/components/dashboard/DashboardShell";
import LeadPipeline from "@/components/dashboard/LeadPipeline";
import MiniCalendar, { type CalendarItem } from "@/components/dashboard/MiniCalendar";
import TaskPanel from "@/components/dashboard/TaskPanel";
import { ActivityFeed, AgendaList, SetupChecklist } from "@/components/dashboard/Widgets";
import { authFetch, getSession } from "@/lib/auth-client";
import {
  BOOKED_STATUSES,
  RANGES,
  bookingDate,
  compactInr,
  daysUntil,
  greeting,
  inRange,
  monthBuckets,
  monthKey,
  rangeStart,
  relativeDay,
  type RangeKey,
  type StudioData,
} from "@/lib/dashboard";
import { TIER_LABEL, formatInr, type PlanTier } from "@/lib/plans";
import { dashboardFor } from "@/lib/roles";

const SECTIONS: DashNavItem[] = [
  { id: "overview", label: "Overview", icon: "grid" },
  { id: "pipeline", label: "Leads & bookings", icon: "kanban" },
  { id: "assignments", label: "Event assignments", icon: "flag" },
  { id: "revenue", label: "Revenue", icon: "chart" },
  { id: "schedule", label: "Schedule", icon: "calendar" },
  { id: "tasks", label: "Tasks", icon: "tasks" },
  { id: "galleries", label: "Galleries", icon: "images" },
  { id: "activity", label: "Activity", icon: "bell" },
];

const LINKS: DashLink[] = [
  { href: "/plans", label: "Plans & pricing", icon: "package" },
  { href: "/events/new", label: "New gallery", icon: "plus" },
  { href: "/events", label: "All events", icon: "images" },
  { href: "/notifications", label: "Notifications", icon: "bell" },
  { href: "/profile", label: "Profile & settings", icon: "user" },
];

const PACKAGE_ROWS: { key: string; label: string }[] = [
  { key: "basic", label: TIER_LABEL.basic },
  { key: "advanced", label: TIER_LABEL.advanced },
  { key: "luxury", label: TIER_LABEL.luxury },
  { key: "custom", label: "Custom" },
  { key: "none", label: "No package" },
];

export default function StudioPage() {
  const router = useRouter();
  const [data, setData] = useState<StudioData | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "signed-out" | "error">("loading");
  const [range, setRange] = useState<RangeKey>("90d");

  const load = useCallback(async () => {
    const session = await getSession().catch(() => null);
    if (!session?.user) {
      setState("signed-out");
      return;
    }
    // Event companies have their own dashboard; clients have the public site.
    if (session.user.role !== "photographer") {
      router.replace(dashboardFor(session.user.role) ?? "/dashboard");
      return;
    }
    try {
      const response = await authFetch("/api/dashboard");
      const payload = (await response.json().catch(() => ({}))) as { data?: StudioData };
      if (!response.ok || !payload.data) throw new Error();
      setData(payload.data);
      setState("ready");
    } catch {
      setState("error");
    }
  }, [router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the session/data fetches resolve
    void load();
  }, [load]);

  const updateBooking = useCallback((id: string, status: string) => {
    setData((prev) => (prev ? { ...prev, bookings: prev.bookings.map((b) => (b.id === id ? { ...b, status, updatedAt: new Date().toISOString() } : b)) } : prev));
  }, []);

  const metrics = useMemo(() => {
    if (!data) return null;
    const start = rangeStart(range);
    const today = new Date();
    const enquiries = data.bookings.filter((b) => inRange(b.createdAt, start));
    const awaiting = data.bookings.filter((b) => b.status === "requested");
    const booked = data.bookings.filter((b) => BOOKED_STATUSES.has(b.status));
    const bookedInRange = booked.filter((b) => inRange(bookingDate(b), start));
    const revenue = bookedInRange.reduce((sum, b) => sum + (b.priceInr ?? 0), 0);
    const convertedInRange = enquiries.filter((b) => BOOKED_STATUSES.has(b.status)).length;
    const decided = enquiries.filter((b) => b.status !== "requested").length;
    const upcoming = data.bookings
      .filter((b) => b.status === "confirmed" && b.scheduledStart && daysUntil(b.scheduledStart, today) >= 0)
      .sort((a, b) => new Date(a.scheduledStart!).getTime() - new Date(b.scheduledStart!).getTime());

    const months = monthBuckets(9, 3);
    const byMonth = new Map<string, number>();
    for (const b of booked) byMonth.set(monthKey(bookingDate(b)), (byMonth.get(monthKey(bookingDate(b))) ?? 0) + (b.priceInr ?? 0));
    const currentKey = monthKey(today);

    const mix = PACKAGE_ROWS.map((row) => {
      const items = bookedInRange.filter((b) => (b.planTier ?? "none") === row.key);
      return { ...row, value: items.reduce((s, b) => s + (b.priceInr ?? 0), 0), count: items.length };
    }).filter((row) => row.count > 0 || ["basic", "advanced", "luxury"].includes(row.key));

    return {
      enquiries: enquiries.length,
      awaiting: awaiting.length,
      revenue,
      avg: bookedInRange.length ? Math.round(revenue / bookedInRange.length) : 0,
      bookedCount: bookedInRange.length,
      // Conversion counts only enquiries that have been answered, so a fresh lead doesn't drag it down.
      conversion: decided ? Math.round((convertedInRange / decided) * 100) : null,
      convertedInRange,
      decided,
      upcoming,
      pipelineValue: awaiting.reduce((s, b) => s + (b.priceInr ?? 0), 0),
      chart: months.map((m) => ({ ...m, value: byMonth.get(m.key) ?? 0, current: m.key === currentKey })),
      mix,
    };
  }, [data, range]);

  if (state === "loading") {
    return (
      <main className="flex-1 py-24">
        <Loader label="Opening your studio" />
      </main>
    );
  }
  if (state === "signed-out" || state === "error" || !data || !metrics) {
    return (
      <main className="flex-1 py-24 text-center">
        <p className="font-display text-3xl">{state === "signed-out" ? "Sign in to open your studio." : "We couldn't load your studio."}</p>
        <div className="mt-8 flex justify-center gap-3">
          {state === "signed-out" ? <Button href="/auth/login">Sign in</Button> : <Button onClick={() => void load()}>Try again</Button>}
        </div>
      </main>
    );
  }

  const firstName = (data.profile?.displayName || data.user.name || "there").split(" ")[0];
  const rangeLabel = RANGES.find((r) => r.key === range)?.label.toLowerCase();

  const calendarItems: CalendarItem[] = [
    ...data.bookings
      .filter((b) => b.scheduledStart && ["confirmed", "requested", "completed"].includes(b.status))
      .map((b) => ({
        id: b.id,
        date: b.scheduledStart!,
        title: `${b.client.name ?? "Client"}${b.eventType ? ` · ${b.eventType}` : ""}`,
        detail: [b.status === "requested" ? "Enquiry" : b.status === "completed" ? "Completed" : "Confirmed shoot", b.location].filter(Boolean).join(" · "),
        kind: "primary" as const,
      })),
    ...data.events
      .filter((e) => e.eventDate)
      .map((e) => ({ id: e.id, date: e.eventDate!, title: e.title, detail: "Gallery", href: `/events/${e.id}`, kind: "secondary" as const })),
  ];

  const agenda = [
    ...metrics.upcoming.map((b) => ({
      id: b.id,
      date: b.scheduledStart!,
      title: b.client.name ?? "Client",
      detail: [b.eventType, b.location].filter(Boolean).join(" · "),
      badge: b.planTier ? (b.planTier === "custom" ? "Custom" : TIER_LABEL[b.planTier as PlanTier]) : undefined,
    })),
  ].slice(0, 6);

  const setup = [
    { key: "plans", label: "Publish your Basic / Advanced / Luxury plans", done: data.setupFlags.plans, href: "/plans" },
    { key: "portfolio", label: "Link a Google Drive portfolio", done: data.setupFlags.portfolio, href: "/profile" },
    { key: "cover", label: "Choose a profile cover photo", done: data.setupFlags.cover, href: `/photographers/${data.user.id}` },
    { key: "services", label: "Pick the services you offer", done: data.setupFlags.services, href: "/profile" },
    { key: "phone", label: "Add a contact phone number", done: data.setupFlags.contactPhone, href: "/profile" },
    { key: "gallery", label: "Publish your first gallery", done: data.events.length > 0, href: "/events/new" },
  ];
  const setupDone = setup.every((s) => s.done);

  return (
    <DashboardShell
      eyebrow="Photographer studio"
      title={
        <>
          {greeting()}, <span className="serif-italic">{firstName}.</span>
        </>
      }
      subtitle={
        <>
          {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
          {metrics.awaiting > 0 ? ` · ${metrics.awaiting} ${metrics.awaiting === 1 ? "enquiry needs" : "enquiries need"} a reply` : ""}
          {metrics.upcoming[0] ? ` · next shoot ${relativeDay(metrics.upcoming[0].scheduledStart!).toLowerCase()}` : ""}
        </>
      }
      actions={
        <>
          <Button href="/events/new" size="sm">
            New gallery
          </Button>
          <Button href="/plans" variant="outline" size="sm">
            Plans & pricing
          </Button>
          <Button href={`/photographers/${data.user.id}`} variant="outline" size="sm">
            View profile
          </Button>
        </>
      }
      sections={SECTIONS}
      links={LINKS}
    >
      {/* KPIs */}
      <section id="overview" aria-labelledby="overview-title" className="scroll-mt-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="overview-title" className="sr-only">
            Overview
          </h2>
          <p className="text-xs text-muted">Figures for the {rangeLabel === "all time" ? "lifetime of your studio" : `last ${rangeLabel}`}, except upcoming shoots and open pipeline.</p>
          <RangeFilter label="Reporting period" value={range} options={RANGES} onChange={setRange} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <Kpi
            label="Enquiries"
            icon="mail"
            value={String(metrics.enquiries)}
            hint={metrics.awaiting ? `${metrics.awaiting} awaiting your reply` : "All answered"}
            tone={metrics.awaiting ? "warning" : "positive"}
          />
          <Kpi
            label="Booked revenue"
            icon="rupee"
            value={compactInr(metrics.revenue)}
            hint={metrics.bookedCount ? `${metrics.bookedCount} bookings · avg ${formatInr(metrics.avg)}` : "No bookings yet"}
          />
          <Kpi
            label="Conversion"
            icon="chart"
            value={metrics.conversion === null ? "—" : `${metrics.conversion}%`}
            hint={metrics.decided ? `${metrics.convertedInRange} of ${metrics.decided} answered enquiries booked` : "Answer enquiries to see this"}
          />
          <Kpi
            label="Upcoming shoots"
            icon="calendar"
            value={String(metrics.upcoming.length)}
            hint={metrics.upcoming[0] ? `Next: ${relativeDay(metrics.upcoming[0].scheduledStart!)}` : "Nothing booked ahead"}
          />
          <Kpi label="Open pipeline" icon="kanban" value={compactInr(metrics.pipelineValue)} hint="Value of enquiries awaiting reply" />
        </div>
      </section>

      <Panel id="pipeline" title="Leads & bookings" description="Every enquiry from first message to delivered work. Open a card to see details and move it along.">
        {data.bookings.length === 0 ? (
          <EmptyState>
            No enquiries yet. Clients book you from your profile —{" "}
            <Link href="/plans" className="text-ink underline underline-offset-4">
              publish your plans
            </Link>{" "}
            so they know what to choose.
          </EmptyState>
        ) : (
          <LeadPipeline bookings={data.bookings} onChange={updateBooking} />
        )}
      </Panel>

      <AssignmentsPanel id="assignments" />

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel id="revenue" title="Booked revenue" description="Confirmed and completed bookings by shoot month, including the next three months." className="xl:col-span-2">
          <ColumnChart data={metrics.chart} format={(v) => compactInr(v)} measure="Booked revenue (₹)" />
        </Panel>
        <Panel title="By package" description={`Booked revenue, ${rangeLabel}`}>
          {metrics.mix.every((row) => row.count === 0) ? (
            <EmptyState>No bookings in this period.</EmptyState>
          ) : (
            <BarList
              measure="Booked revenue by package"
              format={(v) => formatInr(v)}
              rows={metrics.mix.map((row) => ({ key: row.key, label: row.label, value: row.value, detail: `${row.count}×` }))}
            />
          )}
          {data.plans.length === 0 ? (
            <p className="mt-5 text-xs text-muted">
              <Link href="/plans" className="underline underline-offset-4">
                Set up your plans
              </Link>{" "}
              to see which package sells best.
            </p>
          ) : null}
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel id="schedule" title="Calendar" description="Shoots and enquiries by date, plus your gallery dates.">
          <MiniCalendar items={calendarItems} legend={{ primary: "Bookings", secondary: "Galleries" }} />
        </Panel>
        <Panel title="Upcoming shoots" description="Confirmed bookings, soonest first.">
          <AgendaList items={agenda} empty="No confirmed shoots ahead. Confirm an enquiry to see it here." />
        </Panel>
        <Panel id="tasks" title="Tasks" description="Follow-ups, edits, deliveries.">
          <TaskPanel initialTasks={data.tasks} placeholder="e.g. Send edited photos to Riya" />
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel
          id="galleries"
          title="Galleries"
          description={`${data.events.length} event ${data.events.length === 1 ? "gallery" : "galleries"}`}
          action={
            <Link href="/events/new" className="text-xs underline underline-offset-4">
              New gallery
            </Link>
          }
        >
          {data.events.length === 0 ? (
            <EmptyState>Publish a gallery from a Google Drive folder to deliver photos to clients.</EmptyState>
          ) : (
            <ul className="divide-y divide-ink/10">
              {[...data.events]
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                .slice(0, 6)
                .map((event) => (
                  <li key={event.id}>
                    <Link href={`/events/${event.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-bronze">
                      <span className="min-w-0">
                        <span className="block truncate text-sm">{event.title}</span>
                        <span className="block text-xs text-muted">{event.eventDate ? relativeDay(event.eventDate) : "No date"}</span>
                      </span>
                      <span className="shrink-0 border border-ink/15 px-2 py-0.5 text-[0.625rem] uppercase tracking-[0.14em] text-muted">{event.visibility}</span>
                    </Link>
                  </li>
                ))}
            </ul>
          )}
        </Panel>
        <Panel title={setupDone ? "Profile complete" : "Finish your profile"} description="A complete profile gets more enquiries.">
          <SetupChecklist items={setup} label={`${setup.filter((s) => s.done).length} of ${setup.length} done`} />
        </Panel>
        <Panel
          id="activity"
          title="Activity"
          description={data.unreadCount ? `${data.unreadCount} unread` : "You're up to date"}
          action={
            <Link href="/notifications" className="text-xs underline underline-offset-4">
              All
            </Link>
          }
        >
          <ActivityFeed items={data.notifications.slice(0, 6)} />
        </Panel>
      </div>

      <TeamInvites variant="panel" />
    </DashboardShell>
  );
}
