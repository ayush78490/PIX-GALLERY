"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import Button from "@/components/Button";
import Icon from "@/components/Icon";
import Loader from "@/components/Loader";
import { OrgLogo } from "@/components/OrganizationCard";
import { BarList, ColumnChart } from "@/components/dashboard/Charts";
import DashboardShell, { EmptyState, Kpi, Panel, RangeFilter, type DashNavItem } from "@/components/dashboard/DashboardShell";
import MiniCalendar, { type CalendarItem } from "@/components/dashboard/MiniCalendar";
import TaskPanel from "@/components/dashboard/TaskPanel";
import { PLANNER_LINKS } from "@/components/planner/nav";
import { ActivityFeed, AgendaList, Avatar, SetupChecklist } from "@/components/dashboard/Widgets";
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
  type DashEvent,
  type PlannerData,
  type RangeKey,
} from "@/lib/dashboard";
import { TIER_LABEL, formatInr, type PlanTier } from "@/lib/plans";
import { dashboardFor } from "@/lib/roles";

const SECTIONS: DashNavItem[] = [
  { id: "overview", label: "Overview", icon: "grid" },
  { id: "events", label: "Event board", icon: "kanban" },
  { id: "calendar", label: "Calendar", icon: "calendar" },
  { id: "tasks", label: "Tasks", icon: "tasks" },
  { id: "team", label: "Team & hiring", icon: "users" },
  { id: "insights", label: "Insights", icon: "chart" },
  { id: "activity", label: "Activity", icon: "bell" },
];

const LINKS = PLANNER_LINKS;

type Phase = "unscheduled" | "week" | "upcoming" | "completed";

const PHASES: { key: Phase; label: string; hint: string }[] = [
  { key: "unscheduled", label: "Unscheduled", hint: "No date set yet" },
  { key: "week", label: "This week", hint: "Next 7 days" },
  { key: "upcoming", label: "Upcoming", hint: "Further ahead" },
  { key: "completed", label: "Completed", hint: "Past events" },
];

function phaseOf(event: DashEvent): Phase {
  if (!event.eventDate) return "unscheduled";
  const days = daysUntil(event.eventDate);
  if (days < 0) return "completed";
  return days <= 7 ? "week" : "upcoming";
}

const HIRE_STATUS: Record<string, string> = {
  requested: "Awaiting reply",
  confirmed: "Confirmed",
  completed: "Completed",
  declined: "Declined",
  cancelled: "Cancelled",
};

export default function PlannerPage() {
  const router = useRouter();
  const [data, setData] = useState<PlannerData | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "signed-out" | "error">("loading");
  const [range, setRange] = useState<RangeKey>("year");

  const load = useCallback(async () => {
    const session = await getSession().catch(() => null);
    if (!session?.user) {
      setState("signed-out");
      return;
    }
    if (session.user.role !== "organization") {
      router.replace(dashboardFor(session.user.role) ?? "/dashboard");
      return;
    }
    try {
      const response = await authFetch("/api/dashboard");
      const payload = (await response.json().catch(() => ({}))) as { data?: PlannerData };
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

  const metrics = useMemo(() => {
    if (!data) return null;
    const start = rangeStart(range);
    const events = data.events;
    const upcoming = events
      .filter((e) => e.eventDate && daysUntil(e.eventDate) >= 0)
      .sort((a, b) => new Date(a.eventDate!).getTime() - new Date(b.eventDate!).getTime());
    const inPeriod = events.filter((e) => inRange(e.eventDate ?? e.createdAt, start));
    const active = data.team.filter((m) => m.status === "active");
    const invited = data.team.filter((m) => m.status === "invited");
    const bookedHires = data.hires.filter((h) => BOOKED_STATUSES.has(h.status));
    const spend = bookedHires.filter((h) => inRange(bookingDate(h), start)).reduce((s, h) => s + (h.priceInr ?? 0), 0);
    const pendingHires = data.hires.filter((h) => h.status === "requested");
    const openTasks = data.tasks.filter((t) => !t.done);
    const overdue = openTasks.filter((t) => t.dueDate && daysUntil(t.dueDate) < 0);

    // Events per month: six months back, five ahead.
    const months = monthBuckets(12, 5);
    const counts = new Map<string, number>();
    for (const e of events) if (e.eventDate) counts.set(monthKey(e.eventDate), (counts.get(monthKey(e.eventDate)) ?? 0) + 1);
    const currentKey = monthKey(new Date());

    const spendByStatus = ["confirmed", "completed", "requested"].map((status) => {
      const items = data.hires.filter((h) => h.status === status && inRange(bookingDate(h), start));
      return { key: status, label: HIRE_STATUS[status], value: items.reduce((s, h) => s + (h.priceInr ?? 0), 0), count: items.length };
    });

    const tasksByEvent = new Map<string, { done: number; total: number }>();
    for (const t of data.tasks) {
      if (!t.eventId) continue;
      const entry = tasksByEvent.get(t.eventId) ?? { done: 0, total: 0 };
      entry.total += 1;
      if (t.done) entry.done += 1;
      tasksByEvent.set(t.eventId, entry);
    }

    return {
      upcoming,
      next90: upcoming.filter((e) => daysUntil(e.eventDate!) <= 90).length,
      inPeriod: inPeriod.length,
      active,
      invited,
      spend,
      bookedHireCount: bookedHires.length,
      pendingHires,
      openTasks,
      overdue,
      chart: months.map((m) => ({ ...m, value: counts.get(m.key) ?? 0, current: m.key === currentKey })),
      spendByStatus,
      tasksByEvent,
    };
  }, [data, range]);

  if (state === "loading") {
    return (
      <main className="flex-1 py-24">
        <Loader label="Opening your planner" />
      </main>
    );
  }
  if (state === "signed-out" || state === "error" || !data || !metrics) {
    return (
      <main className="flex-1 py-24 text-center">
        <p className="font-display text-3xl">{state === "signed-out" ? "Sign in to open your planner." : "We couldn't load your planner."}</p>
        <div className="mt-8 flex justify-center gap-3">
          {state === "signed-out" ? <Button href="/auth/login">Sign in</Button> : <Button onClick={() => void load()}>Try again</Button>}
        </div>
      </main>
    );
  }

  const org = data.organization;
  const companyName = org?.orgName || data.user.name || "Your company";
  const rangeLabel = RANGES.find((r) => r.key === range)?.label.toLowerCase();
  const nextEvent = metrics.upcoming[0];

  const calendarItems: CalendarItem[] = [
    ...data.events
      .filter((e) => e.eventDate)
      .map((e) => ({ id: e.id, date: e.eventDate!, title: e.title, detail: e.location ?? undefined, href: `/planner/events/${e.id}`, kind: "primary" as const })),
    ...data.hires
      .filter((h) => h.scheduledStart && ["requested", "confirmed"].includes(h.status))
      .map((h) => ({
        id: h.id,
        date: h.scheduledStart!,
        title: `Photographer: ${h.photographer.name ?? "Booked"}`,
        detail: HIRE_STATUS[h.status],
        href: `/photographers/${h.photographer.id}`,
        kind: "secondary" as const,
      })),
  ];

  const flags = data.setupFlags;
  const setup = [
    { key: "logo", label: "Upload your logo", done: Boolean(flags.logo), href: "/workspace#basics" },
    { key: "about", label: "Write a tagline and about", done: Boolean(flags.about), href: "/workspace#basics" },
    { key: "contact", label: "Add a public contact email", done: Boolean(flags.contact), href: "/workspace#basics" },
    { key: "portfolio", label: "Link photos of past events", done: Boolean(flags.portfolio), href: "/workspace#work" },
    { key: "facilities", label: "List your facilities", done: Boolean(flags.facilities), href: "/workspace#facilities" },
    { key: "equipment", label: "Add instruments & equipment", done: Boolean(flags.equipment), href: "/workspace#instruments" },
    { key: "workflow", label: "Describe your workflow", done: Boolean(flags.workflow), href: "/workspace#workflow" },
    { key: "pricing", label: "Publish pricing plans", done: Boolean(flags.pricing), href: "/workspace#pricing" },
    { key: "team", label: "Hire your first photographer", done: Boolean(flags.team), href: "/workspace#team" },
  ];

  return (
    <DashboardShell
      eyebrow="Event planner"
      title={
        <span className="flex items-center gap-4">
          <OrgLogo name={companyName} logo={org?.logo} className="hidden h-12 w-12 sm:flex" />
          <span>
            {greeting()}, <span className="serif-italic">{companyName}.</span>
          </span>
        </span>
      }
      subtitle={
        <>
          {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
          {nextEvent ? ` · next event ${relativeDay(nextEvent.eventDate!).toLowerCase()}: ${nextEvent.title}` : " · no upcoming events"}
          {metrics.overdue.length ? ` · ${metrics.overdue.length} overdue ${metrics.overdue.length === 1 ? "task" : "tasks"}` : ""}
        </>
      }
      actions={
        <>
          <Button href="/planner/events/new" size="sm">
            New event
          </Button>
          <Button href="/workspace#team" variant="outline" size="sm">
            Hire photographers
          </Button>
          {org ? (
            <Button href={`/organizations/${org.id}`} variant="outline" size="sm">
              Public page
            </Button>
          ) : null}
        </>
      }
      sections={SECTIONS}
      links={LINKS}
    >
      {org?.visibility === "private" ? (
        <p className="flex items-center gap-2 border-l-2 border-bronze bg-ivory px-4 py-3 text-sm">
          <Icon name="flag" size={15} className="text-bronze" />
          Your company page is hidden from the public.{" "}
          <Link href="/workspace#basics" className="underline underline-offset-4">
            Make it public
          </Link>
        </p>
      ) : null}

      <section id="overview" aria-labelledby="overview-title" className="scroll-mt-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="overview-title" className="sr-only">
            Overview
          </h2>
          <p className="text-xs text-muted">Events and spend for {rangeLabel === "all time" ? "all time" : `the ${rangeLabel === "this year" ? "year so far" : `last ${rangeLabel}`}`}; other figures are current.</p>
          <RangeFilter label="Reporting period" value={range} options={RANGES} onChange={setRange} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <Kpi label="Next 90 days" icon="calendar" value={String(metrics.next90)} hint={nextEvent ? `Next: ${relativeDay(nextEvent.eventDate!)}` : "Nothing scheduled"} />
          <Kpi label="Events" icon="flag" value={String(metrics.inPeriod)} hint={`${data.events.length} in total`} />
          <Kpi
            label="Photographers"
            icon="users"
            value={String(metrics.active.length)}
            hint={metrics.invited.length ? `${metrics.invited.length} invite${metrics.invited.length === 1 ? "" : "s"} pending` : "On your team"}
          />
          <Kpi
            label="Photography spend"
            icon="rupee"
            value={compactInr(metrics.spend)}
            hint={metrics.pendingHires.length ? `${metrics.pendingHires.length} booking${metrics.pendingHires.length === 1 ? "" : "s"} awaiting reply` : `${metrics.bookedHireCount} confirmed bookings`}
          />
          <Kpi
            label="Open tasks"
            icon="tasks"
            value={String(metrics.openTasks.length)}
            hint={metrics.overdue.length ? `${metrics.overdue.length} overdue` : "Nothing overdue"}
            tone={metrics.overdue.length ? "warning" : "positive"}
          />
        </div>
      </section>

      <Panel
        id="events"
        title="Event board"
        description="Your events by stage. Link tasks to an event to track its checklist here."
        action={
          <Link href="/planner/events/new" className="inline-flex items-center gap-1.5 text-xs underline underline-offset-4">
            <Icon name="plus" size={13} /> New event
          </Link>
        }
      >
        {data.events.length === 0 ? (
          <EmptyState>
            No events yet.{" "}
            <Link href="/planner/events/new" className="text-ink underline underline-offset-4">
              Create your first event
            </Link>{" "}
            to plan it here and publish its gallery.
          </EmptyState>
        ) : (
          <div className="no-scrollbar -mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-1 md:-mx-6 md:px-6 xl:mx-0 xl:grid xl:grid-cols-4 xl:overflow-visible xl:px-0">
            {PHASES.map((phase) => {
              const items = data.events
                .filter((e) => phaseOf(e) === phase.key)
                .sort((a, b) =>
                  phase.key === "completed"
                    ? new Date(b.eventDate!).getTime() - new Date(a.eventDate!).getTime()
                    : new Date(a.eventDate ?? a.createdAt).getTime() - new Date(b.eventDate ?? b.createdAt).getTime(),
                );
              return (
                <section key={phase.key} aria-label={phase.label} className="flex w-72 shrink-0 snap-start flex-col bg-stone/70 p-3 xl:w-auto">
                  <h3 className="px-1 text-sm font-semibold">
                    {phase.label} <span className="tabular font-normal text-muted">{items.length}</span>
                  </h3>
                  <p className="px-1 text-[0.6875rem] text-muted">{phase.hint}</p>
                  <ul className="mt-3 grid max-h-[26rem] content-start gap-2 overflow-y-auto">
                    {items.length === 0 ? <li className="border border-dashed border-ink/15 px-3 py-6 text-center text-xs text-muted">Empty</li> : null}
                    {items.map((event) => {
                      const progress = metrics.tasksByEvent.get(event.id);
                      return (
                        <li key={event.id}>
                          <Link href={`/planner/events/${event.id}`} className="block border border-ink/10 bg-ivory p-3 transition-colors hover:border-ink/40">
                            <span className="block text-sm font-medium">{event.title}</span>
                            <span className="mt-1 block text-xs text-muted">
                              {[event.eventDate ? relativeDay(event.eventDate) : null, event.location].filter(Boolean).join(" · ") || "Add a date and location"}
                            </span>
                            <span className="mt-2 flex flex-wrap items-center gap-2 text-[0.625rem] uppercase tracking-[0.12em] text-muted">
                              <span className="border border-ink/15 px-1.5 py-0.5">{event.visibility}</span>
                              {event.driveFolderId ? <span className="border border-ink/15 px-1.5 py-0.5">Gallery linked</span> : null}
                            </span>
                            {progress ? (
                              <span className="mt-3 block">
                                <span className="flex justify-between text-[0.6875rem] text-muted">
                                  <span>Checklist</span>
                                  <span className="tabular">
                                    {progress.done}/{progress.total}
                                  </span>
                                </span>
                                <span className="mt-1 block h-1 bg-ink/10" aria-hidden="true">
                                  <span className="block h-full bg-ink" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
                                </span>
                              </span>
                            ) : null}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </Panel>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel id="calendar" title="Calendar" description="Events and booked photographers by date.">
          <MiniCalendar items={calendarItems} legend={{ primary: "Events", secondary: "Photographer bookings" }} />
        </Panel>
        <Panel title="Coming up" description="Your next events.">
          <AgendaList
            items={metrics.upcoming.slice(0, 6).map((e) => ({
              id: e.id,
              date: e.eventDate!,
              title: e.title,
              detail: e.location ?? undefined,
              href: `/planner/events/${e.id}`,
              badge: metrics.tasksByEvent.get(e.id) ? `${metrics.tasksByEvent.get(e.id)!.done}/${metrics.tasksByEvent.get(e.id)!.total} tasks` : undefined,
            }))}
            empty="No upcoming events. Add a date to an event to see it here."
          />
        </Panel>
        <Panel id="tasks" title="Tasks" description="Your event checklist: vendors, venues, deliveries.">
          <TaskPanel initialTasks={data.tasks} events={data.events} placeholder="e.g. Confirm stage lighting with vendor" />
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel
          id="team"
          title="Photographer team"
          description={`${metrics.active.length} active · ${metrics.invited.length} invited`}
          action={
            <Link href="/workspace#team" className="text-xs underline underline-offset-4">
              Manage
            </Link>
          }
        >
          {data.team.filter((m) => m.status !== "declined").length === 0 ? (
            <EmptyState>
              No photographers yet.{" "}
              <Link href="/workspace#team" className="text-ink underline underline-offset-4">
                Invite one
              </Link>
              .
            </EmptyState>
          ) : (
            <ul className="divide-y divide-ink/10">
              {data.team
                .filter((m) => m.status !== "declined")
                .slice(0, 8)
                .map((member) => {
                  const name = member.photographer.profile?.displayName || member.photographer.name || "Photographer";
                  return (
                    <li key={member.id}>
                      <Link href={`/photographers/${member.photographer.id}`} className="flex items-center gap-3 py-2.5 hover:text-bronze">
                        <Avatar name={name} image={member.photographer.image} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm">{name}</span>
                          <span className="block truncate text-xs text-muted">{member.roleTitle || member.photographer.profile?.servicesOffered || "Photographer"}</span>
                        </span>
                        <span className={`text-[0.625rem] uppercase tracking-[0.12em] ${member.status === "active" ? "text-[#3f6b4a]" : "text-muted"}`}>
                          {member.status === "active" ? "Active" : "Invited"}
                        </span>
                      </Link>
                    </li>
                  );
                })}
            </ul>
          )}
        </Panel>

        <Panel
          title="Photographer bookings"
          description="Photographers you've booked for events."
          action={
            <Link href="/photographers" className="text-xs underline underline-offset-4">
              Book
            </Link>
          }
          className="xl:col-span-2"
        >
          {data.hires.length === 0 ? (
            <EmptyState>
              Book a photographer from their profile — choose a package or send a custom request — and track it here.
            </EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[32rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-ink/15 text-xs text-muted">
                    <th scope="col" className="py-2 pr-4 font-normal">Photographer</th>
                    <th scope="col" className="py-2 pr-4 font-normal">Date</th>
                    <th scope="col" className="py-2 pr-4 font-normal">Package</th>
                    <th scope="col" className="py-2 pr-4 text-right font-normal">Price</th>
                    <th scope="col" className="py-2 font-normal">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/10">
                  {data.hires.slice(0, 8).map((hire) => (
                    <tr key={hire.id}>
                      <td className="py-2.5 pr-4">
                        <Link href={`/photographers/${hire.photographer.id}`} className="flex items-center gap-2 hover:text-bronze">
                          <Avatar name={hire.photographer.name ?? "P"} image={hire.photographer.image} size="h-7 w-7" />
                          {hire.photographer.name ?? "Photographer"}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-4 text-muted">{hire.scheduledStart ? relativeDay(hire.scheduledStart) : "—"}</td>
                      <td className="py-2.5 pr-4">{hire.planTier ? (hire.planTier === "custom" ? "Custom" : TIER_LABEL[hire.planTier as PlanTier]) : "—"}</td>
                      <td className="tabular py-2.5 pr-4 text-right">{hire.priceInr ? formatInr(hire.priceInr) : "—"}</td>
                      <td className="py-2.5">
                        <span
                          className={`text-xs ${
                            BOOKED_STATUSES.has(hire.status) ? "text-[#3f6b4a]" : hire.status === "requested" ? "text-ink" : "text-muted"
                          }`}
                        >
                          {HIRE_STATUS[hire.status] ?? hire.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel id="insights" title="Events by month" description="Six months back, five ahead." className="xl:col-span-2">
          <ColumnChart data={metrics.chart} format={(v) => `${v} ${v === 1 ? "event" : "events"}`} measure="Events" />
        </Panel>
        <Panel title="Photography spend" description={`By booking status, ${rangeLabel}`}>
          {metrics.spendByStatus.every((r) => r.count === 0) ? (
            <EmptyState>No photographer bookings in this period.</EmptyState>
          ) : (
            <BarList
              measure="Photography spend by status"
              format={(v) => formatInr(v)}
              rows={metrics.spendByStatus.map((r) => ({ key: r.key, label: r.label, value: r.value, detail: `${r.count}×` }))}
            />
          )}
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title={setup.every((s) => s.done) ? "Workspace complete" : "Finish your company page"} description="Complete pages win more enquiries." className="xl:col-span-1">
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
          className="xl:col-span-2"
        >
          <ActivityFeed items={data.notifications.slice(0, 6)} />
        </Panel>
      </div>
    </DashboardShell>
  );
}
