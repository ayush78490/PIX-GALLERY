"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { OrgLogo } from "@/components/OrganizationCard";
import { Avatar } from "@/components/dashboard/Widgets";
import DeliveryLinkField from "@/components/planner/DeliveryLinkField";
import { authFetch } from "@/lib/auth-client";
import { ROLE_LABEL, STAGE_LABEL, STAGE_TONE, crewName, eventStage, formatEventDates, type Assignment, type MyAssignment } from "@/lib/event-planning";

type AssignmentsPanelProps = {
  /** Section id, so dashboards can link to it. */
  id?: string;
  /** Wrapper look: a dashboard panel or a plain profile section. */
  variant?: "panel" | "section";
};

async function saveLink(assignmentId: string, link: string) {
  const response = await authFetch(`/api/assignments/${assignmentId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ driveLink: link }),
  });
  const payload = (await response.json().catch(() => ({}))) as { data?: Assignment; message?: string; imageCount?: number | null };
  if (!response.ok || !payload.data) return { error: payload.message || "Couldn't save the link. Please try again." };
  return { data: payload.data, imageCount: payload.imageCount };
}

/**
 * Events that planners have put this photographer on. Each has an empty Drive
 * link slot: once the event is over they paste the public folder with their
 * photos (and their assistants'), and the planner gets it.
 */
export default function AssignmentsPanel({ id = "assignments", variant = "panel" }: AssignmentsPanelProps) {
  const [items, setItems] = useState<MyAssignment[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await authFetch("/api/assignments");
      const payload = (await response.json().catch(() => ({}))) as { data?: MyAssignment[] };
      if (!response.ok || !payload.data) throw new Error();
      setItems(payload.data);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the fetch resolves
    void load();
  }, [load]);

  const update = (next: Assignment) =>
    setItems((current) =>
      current?.map((item) =>
        item.id === next.id
          ? { ...item, ...next }
          : { ...item, assistants: item.assistants.map((a) => (a.id === next.id ? { ...a, ...next } : a)) },
      ) ?? null,
    );

  const missing = items?.filter((i) => !i.driveFolderId && eventStage(i.event, 1, 0) === "delivering").length ?? 0;

  const wrapper =
    variant === "panel" ? "scroll-mt-24 border border-ink/10 bg-ivory p-5 md:p-6" : "scroll-mt-28 border-t border-ink/10 py-14";

  return (
    <section id={id} aria-labelledby={`${id}-title`} className={wrapper}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={`${id}-title`} className={variant === "panel" ? "font-display text-2xl leading-tight" : "font-display text-3xl md:text-4xl"}>
            Event assignments
          </h2>
          <p className="mt-1 text-xs text-muted">
            Events planners have put you on. After each one, paste the Google Drive folder with your photos: the planner gets it and it appears in
            the client&apos;s library.
          </p>
        </div>
        {missing ? (
          <span className="border border-[#a1392b]/30 bg-[#a1392b]/5 px-2.5 py-1 text-xs text-[#7d2c21]">
            {missing} link{missing === 1 ? "" : "s"} due
          </span>
        ) : null}
      </div>

      <div className="mt-5">
        {failed ? (
          <p className="text-sm text-muted">
            Couldn&apos;t load your assignments.{" "}
            <button
              type="button"
              className="text-ink underline underline-offset-4"
              onClick={() => {
                setFailed(false);
                void load();
              }}
            >
              Try again
            </button>
          </p>
        ) : !items ? (
          <p className="text-sm text-muted">Loading…</p>
        ) : items.length === 0 ? (
          <p className="border border-dashed border-ink/15 px-4 py-6 text-center text-sm text-muted">
            No event assignments yet. When an event planner adds you to an event, it shows up here.
          </p>
        ) : (
          <ul className="grid gap-4">
            {items.map((item) => {
              const stage = eventStage(item.event, 1, item.driveFolderId ? 1 : 0);
              const org = item.event.owner.organization;
              const orgName = org?.orgName?.trim() || item.event.owner.name?.trim() || "Event planner";
              return (
                <li key={item.id} className="border border-ink/10 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-xl leading-tight">{item.event.title}</p>
                      <p className="mt-1 text-xs text-muted">
                        {formatEventDates(item.event.eventDate, item.event.endDate)}
                        {item.event.location ? ` · ${item.event.location}` : ""}
                        {` · ${ROLE_LABEL[item.role]}`}
                      </p>
                      <p className="mt-2 flex items-center gap-2 text-xs">
                        <OrgLogo name={orgName} logo={org?.logo ?? null} className="h-5 w-5 text-[0.625rem]" />
                        {org?.id ? (
                          <Link href={`/organizations/${org.id}`} className="hover:text-bronze">
                            {orgName}
                          </Link>
                        ) : (
                          orgName
                        )}
                      </p>
                    </div>
                    <span className={`border px-2.5 py-1 text-[0.6875rem] ${STAGE_TONE[stage]}`}>
                      {item.driveFolderId ? "Delivered" : STAGE_LABEL[stage]}
                    </span>
                  </div>

                  <div className="mt-4">
                    <p className="eyebrow text-muted">Your photos</p>
                    <DeliveryLinkField
                      id={`my-link-${item.id}`}
                      label={`Drive link for your photos of ${item.event.title}`}
                      link={item.driveLink}
                      submittedAt={item.submittedAt}
                      onSave={async (link) => {
                        const result = await saveLink(item.id, link);
                        if (result.data) update(result.data);
                        return result;
                      }}
                    />
                  </div>

                  {item.assistants.length ? (
                    <div className="mt-4 grid gap-3 border-t border-ink/10 pt-4">
                      <p className="eyebrow text-muted">Your assistants</p>
                      {item.assistants.map((assistant) => {
                        const name = crewName(assistant);
                        return (
                          <div key={assistant.id} className="grid gap-2 md:grid-cols-[12rem_1fr] md:items-start">
                            <div className="flex items-center gap-2 text-sm">
                              <Avatar name={name} image={assistant.user?.image} size="h-7 w-7" />
                              <span className="truncate">{name}</span>
                            </div>
                            <DeliveryLinkField
                              id={`asst-link-${assistant.id}`}
                              label={`Drive link for ${name}'s photos`}
                              link={assistant.driveLink}
                              submittedAt={assistant.submittedAt}
                              compact
                              onSave={async (link) => {
                                const result = await saveLink(assistant.id, link);
                                if (result.data) update(result.data);
                                return result;
                              }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
