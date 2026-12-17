"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import Button from "@/components/Button";
import Icon from "@/components/Icon";
import Loader from "@/components/Loader";
import DashboardShell, { EmptyState, Kpi, Panel } from "@/components/dashboard/DashboardShell";
import { PLANNER_LINKS } from "@/components/planner/nav";
import { authFetch } from "@/lib/auth-client";
import {
  STAGE_LABEL,
  STAGE_TONE,
  eventStage,
  formatEventDates,
  libraryPath,
  type EventStage,
  type PlannerEventSummary,
} from "@/lib/event-planning";
import { useRoleGuard } from "@/lib/use-role-guard";

type Filter = "all" | "active" | "awaiting" | "done";

const FILTERS: { key: Filter; label: string; stages: EventStage[] | null }[] = [
  { key: "all", label: "All", stages: null },
  { key: "active", label: "Upcoming", stages: ["unscheduled", "upcoming", "today"] },
  { key: "awaiting", label: "Awaiting photos", stages: ["delivering"] },
  { key: "done", label: "Delivered", stages: ["delivered"] },
];

export default function ManagedEventsPage() {
  const { state } = useRoleGuard("organization");
  const [events, setEvents] = useState<PlannerEventSummary[] | null>(null);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");

  const load = useCallback(async () => {
    setError(false);
    try {
      const response = await authFetch("/api/planner/events");
      const payload = (await response.json().catch(() => ({}))) as { data?: PlannerEventSummary[] };
      if (!response.ok || !payload.data) throw new Error();
      setEvents(payload.data);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the fetch resolves
    if (state === "ready") void load();
  }, [state, load]);

  const rows = useMemo(
    () => (events ?? []).map((event) => ({ event, stage: eventStage(event, event.crew, event.delivered) })),
    [events],
  );
  const counts = useMemo(() => {
    const count = (stages: EventStage[]) => rows.filter((r) => stages.includes(r.stage)).length;
    return {
      upcoming: count(["unscheduled", "upcoming", "today"]),
      awaiting: count(["delivering"]),
      delivered: count(["delivered"]),
      shared: rows.filter((r) => r.event.libraryCode).length,
    };
  }, [rows]);
  const visible = useMemo(() => {
    const stages = FILTERS.find((f) => f.key === filter)?.stages;
    return stages ? rows.filter((r) => stages.includes(r.stage)) : rows;
  }, [rows, filter]);

  if (state !== "ready" || (!events && !error)) {
    return (
      <main className="flex flex-1 items-center justify-center py-32">
        {state === "signed-out" ? <Button href="/auth/login">Sign in to see your events</Button> : <Loader label="Loading your events" />}
      </main>
    );
  }

  return (
    <DashboardShell
      eyebrow="Managed events"
      title={
        <>
          Your <span className="serif-italic">events</span>
        </>
      }
      subtitle="Every event you run: who's shooting it, whose photos are in, and the library you share with the client."
      actions={
        <Button href="/planner/events/new" size="sm">
          <Icon name="plus" size={14} /> New event
        </Button>
      }
      sections={[]}
      links={PLANNER_LINKS}
    >
      {error ? (
        <Panel title="Couldn't load your events">
          <Button onClick={() => void load()}>Try again</Button>
        </Panel>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <Kpi label="Upcoming" value={String(counts.upcoming)} icon="calendar" hint="Not over yet" />
            <Kpi label="Awaiting photos" value={String(counts.awaiting)} icon="clock" hint="Over, links still missing" />
            <Kpi label="Delivered" value={String(counts.delivered)} icon="check" hint="Every crew link is in" />
            <Kpi label="Libraries shared" value={String(counts.shared)} icon="link" hint="Client link is live" />
          </div>

          <Panel
            title="Events"
            action={
              <div role="group" aria-label="Filter events" className="flex flex-wrap gap-1">
                {FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    aria-pressed={filter === f.key}
                    onClick={() => setFilter(f.key)}
                    className={`px-3 py-1.5 text-xs transition-colors ${filter === f.key ? "bg-ink text-ivory" : "border border-ink/15 hover:border-ink/40"}`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            }
          >
            {visible.length === 0 ? (
              <EmptyState>
                {rows.length === 0 ? (
                  <>
                    No events yet.{" "}
                    <Link href="/planner/events/new" className="text-ink underline underline-offset-4">
                      Add your first event
                    </Link>{" "}
                    and assign its photographers.
                  </>
                ) : (
                  "No events in this view."
                )}
              </EmptyState>
            ) : (
              <ul className="divide-y divide-ink/10">
                {visible.map(({ event, stage }) => (
                  <li key={event.id}>
                    <Link
                      href={`/planner/events/${event.id}`}
                      className="grid gap-3 py-4 transition-colors hover:bg-ink/[0.03] md:grid-cols-[1fr_auto_auto] md:items-center md:gap-6 md:px-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-display text-xl">{event.title}</p>
                        <p className="mt-1 truncate text-xs text-muted">
                          {formatEventDates(event.eventDate, event.endDate)}
                          {event.location ? ` · ${event.location}` : ""}
                          {event.clientName ? ` · for ${event.clientName}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-4 text-xs text-muted">
                        <span className="tabular">
                          {event.crew === 0 ? "No crew yet" : `${event.delivered}/${event.crew} links in`}
                        </span>
                        {event.libraryCode ? (
                          <span className="inline-flex items-center gap-1 text-ink" title={libraryPath(event.libraryCode)}>
                            <Icon name="link" size={13} /> Shared
                          </span>
                        ) : null}
                      </div>
                      <span className={`justify-self-start border px-2.5 py-1 text-[0.6875rem] ${STAGE_TONE[stage]}`}>{STAGE_LABEL[stage]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </>
      )}
    </DashboardShell>
  );
}
