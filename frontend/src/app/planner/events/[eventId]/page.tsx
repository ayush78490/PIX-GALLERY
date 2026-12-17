"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Button from "@/components/Button";
import Icon from "@/components/Icon";
import Loader from "@/components/Loader";
import DashboardShell, { EmptyState, Kpi, Panel, type DashNavItem } from "@/components/dashboard/DashboardShell";
import { Progress } from "@/components/dashboard/Charts";
import { Avatar } from "@/components/dashboard/Widgets";
import EventForm, { eventPayload, formValuesFrom } from "@/components/planner/EventForm";
import { PLANNER_LINKS } from "@/components/planner/nav";
import { authFetch } from "@/lib/auth-client";
import {
  ROLE_LABEL,
  STAGE_LABEL,
  STAGE_TONE,
  crewName,
  eventStage,
  formatEventDates,
  libraryPath,
  libraryUrl,
  type Assignment,
  type CrewRole,
  type PlannerEventDetail,
} from "@/lib/event-planning";
import type { ApiOrganization, OrgTeamMember } from "@/lib/organizations";
import { useRoleGuard } from "@/lib/use-role-guard";

const SECTIONS: DashNavItem[] = [
  { id: "details", label: "Details", icon: "flag" },
  { id: "crew", label: "Crew & deliveries", icon: "users" },
  { id: "library", label: "Client library", icon: "images" },
];

type JsonResult<T> = { ok: boolean; data?: T; message?: string; imageCount?: number | null };

async function send<T>(path: string, method: string, body?: unknown): Promise<JsonResult<T>> {
  const response = await authFetch(path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const payload = (await response.json().catch(() => ({}))) as JsonResult<T>;
  return { ...payload, ok: response.ok && payload.ok !== false };
}

export default function ManagedEventPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = use(params);
  const router = useRouter();
  const { state } = useRoleGuard("organization");
  const [event, setEvent] = useState<PlannerEventDetail | null>(null);
  const [team, setTeam] = useState<OrgTeamMember[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [editing, setEditing] = useState(false);

  const base = `/api/planner/events/${eventId}`;

  const load = useCallback(async () => {
    const [eventRes, orgRes] = await Promise.all([
      send<PlannerEventDetail>(base, "GET").catch(() => null),
      send<ApiOrganization>("/api/organizations/me", "GET").catch(() => null),
    ]);
    if (!eventRes?.ok || !eventRes.data) {
      setLoadState(eventRes?.message === "Event not found." ? "missing" : "error");
      return;
    }
    setEvent(eventRes.data);
    setTeam((orgRes?.data?.photographers ?? []).filter((m) => m.status === "active"));
    setLoadState("ready");
  }, [base]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the fetches resolve
    if (state === "ready") void load();
  }, [state, load]);

  // Links such as /planner/events/<id>#crew arrive before the page has content.
  const ready = loadState === "ready";
  useEffect(() => {
    if (!ready) return;
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, [ready]);

  const replaceAssignment = useCallback((next: Assignment) => {
    setEvent((current) =>
      current ? { ...current, assignments: current.assignments.map((a) => (a.id === next.id ? { ...a, ...next } : a)) } : current,
    );
  }, []);

  if (state === "signed-out") {
    return (
      <main className="flex flex-1 items-center justify-center py-32">
        <Button href="/auth/login">Sign in to manage this event</Button>
      </main>
    );
  }
  if (state !== "ready" || loadState === "loading") {
    return (
      <main className="flex flex-1 items-center justify-center py-32">
        <Loader label="Loading event" />
      </main>
    );
  }
  if (loadState !== "ready" || !event) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-6 py-32 text-center">
        <p className="font-display text-3xl">{loadState === "missing" ? "This event doesn't exist." : "Couldn't load this event."}</p>
        <div className="flex gap-3">
          {loadState === "error" ? <Button onClick={() => void load()}>Try again</Button> : null}
          <Button href="/planner/events" variant="outline">
            All events
          </Button>
        </div>
      </main>
    );
  }

  const crew = event.assignments;
  const delivered = crew.filter((a) => a.driveFolderId).length;
  const stage = eventStage(event, crew.length, delivered);

  return (
    <DashboardShell
      eyebrow="Managed event"
      title={event.title}
      subtitle={
        <>
          {formatEventDates(event.eventDate, event.endDate)}
          {event.location ? ` · ${event.location}` : ""}
          {event.clientName ? ` · for ${event.clientName}` : ""}
        </>
      }
      actions={
        <>
          <span className={`inline-flex items-center border px-3 text-xs ${STAGE_TONE[stage]}`}>{STAGE_LABEL[stage]}</span>
          <Button href="/planner/events" variant="outline" size="sm">
            All events
          </Button>
        </>
      }
      sections={SECTIONS}
      links={PLANNER_LINKS}
    >
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Photographers" value={String(crew.filter((a) => a.role === "photographer").length)} icon="users" />
        <Kpi label="Assistants" value={String(crew.filter((a) => a.role === "assistant").length)} icon="user" />
        <Kpi
          label="Links in"
          value={crew.length ? `${delivered}/${crew.length}` : "—"}
          icon="check"
          tone={crew.length && delivered === crew.length ? "positive" : stage === "delivering" ? "warning" : "neutral"}
          hint={crew.length ? undefined : "Add your crew below"}
        />
        <Kpi label="Client library" value={event.libraryCode ? "Shared" : "Not shared"} icon="link" />
      </div>

      <Panel
        id="details"
        title="Details"
        action={
          editing ? null : (
            <button type="button" onClick={() => setEditing(true)} className="text-xs underline underline-offset-4">
              Edit details
            </button>
          )
        }
      >
        {editing ? (
          <EventForm
            initial={formValuesFrom(event)}
            submitLabel="Save changes"
            onCancel={() => setEditing(false)}
            onSubmit={async (values) => {
              const result = await send<PlannerEventDetail>(base, "PATCH", eventPayload(values));
              if (!result.ok || !result.data) return result.message || "Couldn't save the event.";
              setEvent(result.data);
              setEditing(false);
              return null;
            }}
          />
        ) : (
          <dl className="grid gap-x-8 gap-y-5 text-sm sm:grid-cols-2 xl:grid-cols-3">
            <Detail label="Dates">{formatEventDates(event.eventDate, event.endDate)}</Detail>
            <Detail label="Venue">{event.location}</Detail>
            <Detail label="Client">{event.clientName}</Detail>
            <Detail label="Client email">
              {event.clientEmail ? (
                <a className="underline underline-offset-4" href={`mailto:${event.clientEmail}`}>
                  {event.clientEmail}
                </a>
              ) : null}
            </Detail>
            <Detail label="Client phone">
              {event.clientPhone ? (
                <a className="underline underline-offset-4" href={`tel:${event.clientPhone}`}>
                  {event.clientPhone}
                </a>
              ) : null}
            </Detail>
            <div className="sm:col-span-2 xl:col-span-3">
              <Detail label="Notes for the crew">{event.description ? <span className="whitespace-pre-line">{event.description}</span> : null}</Detail>
            </div>
          </dl>
        )}
      </Panel>

      <Panel
        id="crew"
        title="Crew & deliveries"
        description="Everyone starts with an empty link. After the event, each photographer pastes their Drive folder from their own studio (and their assistants' too), and it shows up here."
      >
        {crew.length > 0 ? (
          <div className="mb-6">
            <Progress value={delivered} total={crew.length} label={`${delivered} of ${crew.length} links in`} />
          </div>
        ) : null}
        <CrewList
          crew={crew}
          base={base}
          onChange={replaceAssignment}
          onRemove={(id) =>
            setEvent((current) =>
              current
                ? {
                    ...current,
                    assignments: current.assignments
                      .filter((a) => a.id !== id)
                      .map((a) => (a.leadId === id ? { ...a, leadId: null } : a)),
                  }
                : current,
            )
          }
        />
        <AddCrewForm
          base={base}
          crew={crew}
          team={team}
          onAdded={(assignment) => setEvent((current) => (current ? { ...current, assignments: [...current.assignments, assignment] } : current))}
        />
      </Panel>

      <LibraryPanel
        base={base}
        code={event.libraryCode}
        delivered={delivered}
        crew={crew.length}
        onChange={(libraryCode) => setEvent((current) => (current ? { ...current, libraryCode } : current))}
      />

      <Panel title="Delete event" description="Removes the event, its crew list and the client library link. Photos stay in everyone's Drive.">
        <DeleteEvent
          title={event.title}
          onDelete={async () => {
            const result = await send(base, "DELETE");
            if (result.ok) router.push("/planner/events");
            return result.ok ? null : result.message || "Couldn't delete the event.";
          }}
        />
      </Panel>
    </DashboardShell>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="eyebrow text-muted">{label}</dt>
      <dd className="mt-1.5">{children || <span className="text-muted">—</span>}</dd>
    </div>
  );
}

/* ───────────────────────── Crew list ───────────────────────── */

type CrewListProps = {
  crew: Assignment[];
  base: string;
  onChange: (next: Assignment) => void;
  onRemove: (id: string) => void;
};

function CrewList({ crew, base, onChange, onRemove }: CrewListProps) {
  const photographers = crew.filter((a) => a.role === "photographer");
  const groups = useMemo(() => {
    const ids = new Set(photographers.map((p) => p.id));
    return {
      byLead: (id: string) => crew.filter((a) => a.role === "assistant" && a.leadId === id),
      loose: crew.filter((a) => a.role === "assistant" && (!a.leadId || !ids.has(a.leadId))),
    };
  }, [crew, photographers]);

  if (crew.length === 0) {
    return <EmptyState>No one on this event yet. Add photographers and assistants below.</EmptyState>;
  }

  const row = (assignment: Assignment, nested = false) => (
    <CrewRow key={assignment.id} assignment={assignment} base={base} photographers={photographers} nested={nested} onChange={onChange} onRemove={onRemove} />
  );

  return (
    <ul className="divide-y divide-ink/10 border-y border-ink/10">
      {photographers.map((p) => (
        <li key={p.id}>
          <ul>
            {row(p)}
            {groups.byLead(p.id).map((a) => row(a, true))}
          </ul>
        </li>
      ))}
      {groups.loose.length ? (
        <li>
          <p className="eyebrow pt-4 text-muted">Assistants without a lead</p>
          <ul>{groups.loose.map((a) => row(a))}</ul>
        </li>
      ) : null}
    </ul>
  );
}

type CrewRowProps = {
  assignment: Assignment;
  base: string;
  photographers: Assignment[];
  nested: boolean;
  onChange: (next: Assignment) => void;
  onRemove: (id: string) => void;
};

function CrewRow({ assignment, base, photographers, nested, onChange, onRemove }: CrewRowProps) {
  const name = crewName(assignment);
  const lead = photographers.find((p) => p.id === assignment.leadId) ?? null;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const path = `${base}/assignments/${assignment.id}`;

  async function remove() {
    if (!window.confirm(`Take ${name} off this event?`)) return;
    setBusy(true);
    const result = await send(path, "DELETE").catch(() => ({ ok: false, message: undefined }) as JsonResult<unknown>);
    setBusy(false);
    if (result.ok) onRemove(assignment.id);
    else setError(result.message || "Couldn't remove them.");
  }

  async function setLead(leadId: string) {
    setError(null);
    const result = await send<Assignment>(path, "PATCH", { leadId: leadId || null });
    if (result.ok && result.data) onChange(result.data);
    else setError(result.message || "Couldn't change the lead.");
  }

  return (
    <li className={`grid gap-3 py-4 md:grid-cols-[minmax(0,15rem)_1fr_auto] md:items-start md:gap-6 ${nested ? "md:pl-8" : ""}`}>
      <div className="flex min-w-0 items-center gap-3">
        {nested ? <span aria-hidden="true" className="hidden text-muted md:inline">↳</span> : null}
        <Avatar name={name} image={assignment.user?.image} />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">
            {assignment.userId ? (
              <Link href={`/photographers/${assignment.userId}`} className="hover:text-bronze">
                {name}
              </Link>
            ) : (
              name
            )}
          </p>
          <p className="truncate text-xs text-muted">
            {ROLE_LABEL[assignment.role]}
            {assignment.userId ? "" : " · no account"}
          </p>
        </div>
      </div>

      <div className="min-w-0">
        <DeliveryStatus assignment={assignment} leadName={lead ? crewName(lead) : null} />
        {assignment.note ? <p className="mt-2 text-xs text-muted">Note: {assignment.note}</p> : null}
        {assignment.role === "assistant" && photographers.length > 0 ? (
          <div className="mt-2 flex items-center gap-2 text-xs">
            <label htmlFor={`lead-${assignment.id}`} className="text-muted">
              Works under
            </label>
            <select
              id={`lead-${assignment.id}`}
              className="border border-ink/15 bg-ivory px-2 py-1"
              value={assignment.leadId ?? ""}
              onChange={(e) => void setLead(e.target.value)}
            >
              {assignment.userId || !assignment.leadId ? <option value="">{assignment.userId ? "No lead" : "Choose a lead…"}</option> : null}
              {photographers.map((p) => (
                <option key={p.id} value={p.id}>
                  {crewName(p)}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="mt-1 text-xs text-[#a1392b]">
            {error}
          </p>
        ) : null}
      </div>

      <button
        type="button"
        onClick={() => void remove()}
        disabled={busy}
        aria-label={`Remove ${name}`}
        className="justify-self-start text-xs text-muted underline underline-offset-4 hover:text-[#a1392b] md:justify-self-end"
      >
        Remove
      </button>
    </li>
  );
}

/** What the planner sees of a delivery: read-only, since only the photographers paste links. */
function DeliveryStatus({ assignment, leadName }: { assignment: Assignment; leadName: string | null }) {
  if (assignment.driveLink) {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <span className="inline-flex items-center gap-1 text-[#24533a]">
          <Icon name="check" size={14} /> Photos delivered
          {assignment.submittedAt ? (
            <span className="text-muted">· {new Date(assignment.submittedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
          ) : null}
        </span>
        <a href={assignment.driveLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-bronze">
          Open in Drive <Icon name="arrowUpRight" size={12} />
        </a>
      </div>
    );
  }
  const who = assignment.userId ? "them" : leadName ? leadName : null;
  return (
    <p className={`inline-flex items-center gap-1.5 border border-dashed px-3 py-2 text-xs ${who ? "border-ink/20 text-muted" : "border-[#a1392b]/40 text-[#7d2c21]"}`}>
      <Icon name="clock" size={14} />
      {who ? `Waiting for the Drive link from ${who}` : "No one can deliver for this assistant: choose a lead photographer"}
    </p>
  );
}

/* ───────────────────────── Add crew ───────────────────────── */

type AddMode = "team" | "email" | "name";

function AddCrewForm({ base, crew, team, onAdded }: { base: string; crew: Assignment[]; team: OrgTeamMember[]; onAdded: (a: Assignment) => void }) {
  const onCrew = new Set(crew.map((a) => a.userId).filter(Boolean));
  const available = team.filter((m) => !onCrew.has(m.photographer.id));
  const photographers = crew.filter((a) => a.role === "photographer");

  const [mode, setMode] = useState<AddMode>(available.length ? "team" : "email");
  const [role, setRole] = useState<CrewRole>("photographer");
  const [memberId, setMemberId] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [leadId, setLeadId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const who = mode === "team" ? memberId : mode === "email" ? email.trim() : name.trim();
  // Without an account, someone can only deliver through a lead photographer.
  const nameOnly = mode === "name";
  const effectiveRole: CrewRole = nameOnly ? "assistant" : role;
  const missingLead = nameOnly && !leadId;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!who || missingLead) return;
    setBusy(true);
    setError(null);
    const body = {
      role: effectiveRole,
      leadId: effectiveRole === "assistant" && leadId ? leadId : undefined,
      ...(mode === "team" ? { userId: memberId } : mode === "email" ? { email: email.trim() } : { name: name.trim() }),
    };
    const result = await send<Assignment>(`${base}/assignments`, "POST", body).catch(
      () => ({ ok: false, message: undefined }) as JsonResult<Assignment>,
    );
    setBusy(false);
    if (!result.ok || !result.data) {
      setError(result.message || "Couldn't add them. Please try again.");
      return;
    }
    onAdded(result.data);
    setMemberId("");
    setEmail("");
    setName("");
  }

  const tab = (key: AddMode, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === key}
      onClick={() => {
        setMode(key);
        setError(null);
      }}
      className={`px-3 py-1.5 text-xs transition-colors ${mode === key ? "bg-ink text-ivory" : "border border-ink/15 hover:border-ink/40"}`}
    >
      {label}
    </button>
  );

  return (
    <form onSubmit={submit} className="mt-8 border border-dashed border-ink/20 p-5">
      <p className="font-display text-xl">Add to the crew</p>
      <div role="tablist" aria-label="How to add them" className="mt-4 flex flex-wrap gap-1">
        {tab("team", `From your team${team.length ? ` (${available.length})` : ""}`)}
        {tab("email", "Photographer's email")}
        {tab("name", "Name only")}
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-[1fr_12rem] md:items-end">
        {mode === "team" ? (
          available.length ? (
            <div>
              <label htmlFor="crew-member" className="field-label">
                Team member
              </label>
              <select id="crew-member" className="field" value={memberId} onChange={(e) => setMemberId(e.target.value)}>
                <option value="">Choose a photographer…</option>
                {available.map((m) => (
                  <option key={m.id} value={m.photographer.id}>
                    {m.photographer.profile?.displayName?.trim() || m.photographer.name || "Photographer"}
                    {m.roleTitle ? ` — ${m.roleTitle}` : ""}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <p className="text-sm text-muted">
              {team.length ? "Everyone on your team is already on this event." : "Your team is empty."}{" "}
              <Link href="/workspace#team" className="text-ink underline underline-offset-4">
                Hire photographers
              </Link>{" "}
              or add someone by email.
            </p>
          )
        ) : mode === "email" ? (
          <div>
            <label htmlFor="crew-email" className="field-label">
              Their PixGallery account email
            </label>
            <input id="crew-email" type="email" className="field" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        ) : (
          <div>
            <label htmlFor="crew-name" className="field-label">
              Assistant&apos;s name <span className="normal-case tracking-normal">(no account: their lead photographer delivers their photos)</span>
            </label>
            <input id="crew-name" className="field" placeholder="Rohan (second shooter)" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
          </div>
        )}
        <div>
          <label htmlFor="crew-role" className="field-label">
            Role
          </label>
          <select id="crew-role" className="field" value={effectiveRole} disabled={nameOnly} onChange={(e) => setRole(e.target.value as CrewRole)}>
            <option value="photographer">Photographer</option>
            <option value="assistant">Assistant</option>
          </select>
        </div>
      </div>

      {nameOnly && photographers.length === 0 ? (
        <p className="mt-5 text-sm text-[#7d2c21]">Add a photographer with an account first: assistants without one deliver through their lead photographer.</p>
      ) : effectiveRole === "assistant" && photographers.length > 0 ? (
        <div className="mt-5 max-w-sm">
          <label htmlFor="crew-lead" className="field-label">
            Works under{nameOnly ? " *" : ""}
          </label>
          <select id="crew-lead" className="field" value={leadId} onChange={(e) => setLeadId(e.target.value)}>
            <option value="">{nameOnly ? "Choose a lead photographer…" : "No lead"}</option>
            {photographers.map((p) => (
              <option key={p.id} value={p.id}>
                {crewName(p)}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-muted">The lead photographer pastes the assistant&apos;s Drive link from their studio.</p>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-4 border-l-2 border-[#a1392b] bg-[#a1392b]/5 px-4 py-3 text-sm text-[#a1392b]">
          {error}
        </p>
      ) : null}

      <div className="mt-5">
        <Button type="submit" size="sm" disabled={busy || !who || missingLead}>
          <Icon name="plus" size={14} /> {busy ? "Adding…" : "Add to crew"}
        </Button>
      </div>
    </form>
  );
}

/* ───────────────────────── Client library ───────────────────────── */

type LibraryPanelProps = {
  base: string;
  code: string | null;
  delivered: number;
  crew: number;
  onChange: (code: string | null) => void;
};

function LibraryPanel({ base, code, delivered, crew, onChange }: LibraryPanelProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function update(enabled: boolean, regenerate = false) {
    setBusy(true);
    setError(null);
    const result = await send<{ libraryCode: string | null }>(`${base}/library`, "POST", { enabled, regenerate }).catch(
      () => ({ ok: false, message: undefined }) as JsonResult<{ libraryCode: string | null }>,
    );
    setBusy(false);
    if (!result.ok || !result.data) {
      setError(result.message || "Couldn't update the library link.");
      return;
    }
    onChange(result.data.libraryCode);
  }

  async function copy() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(libraryUrl(code));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Couldn't copy. Select the link and copy it yourself.");
    }
  }

  return (
    <Panel
      id="library"
      title="Client photo library"
      description="One link for your client: every crew member's photos in one gallery, loaded straight from their Drive folders."
    >
      {code ? (
        <div className="grid gap-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="library-url" className="sr-only">
              Library link
            </label>
            <input id="library-url" readOnly value={libraryUrl(code)} onFocus={(e) => e.target.select()} className="min-w-0 flex-1 border border-ink/15 bg-stone/40 px-3 py-2.5 text-sm" />
            <Button size="sm" onClick={() => void copy()}>
              {copied ? "Copied" : "Copy link"}
            </Button>
            <Button size="sm" variant="outline" href={libraryPath(code)} external>
              Open
            </Button>
          </div>
          <p className="text-xs text-muted" role="status">
            {delivered === 0
              ? "No photos delivered yet. The library fills in as each crew member pastes their link."
              : `Showing photos from ${delivered} of ${crew} crew member${crew === 1 ? "" : "s"}.`}
          </p>
          <div className="flex flex-wrap gap-4 text-xs">
            <button
              type="button"
              disabled={busy}
              className="underline underline-offset-4"
              onClick={() => {
                if (window.confirm("Make a new link? The current one will stop working.")) void update(true, true);
              }}
            >
              Make a new link
            </button>
            <button
              type="button"
              disabled={busy}
              className="text-muted underline underline-offset-4 hover:text-[#a1392b]"
              onClick={() => {
                if (window.confirm("Stop sharing? The link will stop working.")) void update(false);
              }}
            >
              Stop sharing
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-start gap-4">
          <p className="max-w-xl text-sm text-muted">
            Not shared yet. Create a private link and send it to your client. Only people with the link can open it, and you can turn it off at any time.
          </p>
          <Button size="sm" disabled={busy} onClick={() => void update(true)}>
            <Icon name="link" size={14} /> Create share link
          </Button>
        </div>
      )}
      {error ? (
        <p role="alert" className="mt-3 text-sm text-[#a1392b]">
          {error}
        </p>
      ) : null}
    </Panel>
  );
}

function DeleteEvent({ title, onDelete }: { title: string; onDelete: () => Promise<string | null> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <button
        type="button"
        disabled={busy}
        className="border border-[#a1392b]/50 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#a1392b] transition-colors hover:bg-[#a1392b] hover:text-ivory disabled:opacity-50"
        onClick={async () => {
          if (!window.confirm(`Delete "${title}"? This can't be undone.`)) return;
          setBusy(true);
          setError(await onDelete());
          setBusy(false);
        }}
      >
        Delete event
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-[#a1392b]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
