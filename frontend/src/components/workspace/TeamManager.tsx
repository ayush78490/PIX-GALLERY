"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Button from "@/components/Button";
import Icon from "@/components/Icon";
import { fetchProfiles, type ApiProfile } from "@/lib/api";
import { authFetch } from "@/lib/auth-client";
import { memberName, type OrgTeamMember } from "@/lib/organizations";

type TeamManagerProps = {
  team: OrgTeamMember[];
  onChanged: () => Promise<void> | void;
};

const STATUS_LABEL: Record<string, string> = { active: "On the team", invited: "Invite sent", declined: "Declined" };

function Avatar({ name, image }: { name: string; image?: string | null }) {
  return image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={image} alt="" referrerPolicy="no-referrer" className="h-11 w-11 shrink-0 rounded-full object-cover" />
  ) : (
    <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink font-display text-lg text-ivory">
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

/** The company's photographers: current team, open invites, and a search to hire more. */
export default function TeamManager({ team, onChanged }: TeamManagerProps) {
  const [profiles, setProfiles] = useState<ApiProfile[] | null>(null);
  const [query, setQuery] = useState("");
  const [inviting, setInviting] = useState<string | null>(null);
  const [roleTitle, setRoleTitle] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetchProfiles().then((list) => {
      if (active) setProfiles(list);
    });
    return () => {
      active = false;
    };
  }, []);

  const taken = useMemo(() => new Map(team.map((member) => [member.photographer.id, member.status])), [team]);
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (profiles ?? [])
      .filter((p) => p.userId && (p.portfolioVisibility ?? "public") !== "private")
      .filter((p) => {
        if (!q) return true;
        return [p.displayName, p.user?.name, p.servicesOffered, p.user?.organization?.address]
          .filter(Boolean)
          .some((value) => value!.toLowerCase().includes(q));
      })
      .slice(0, 12);
  }, [profiles, query]);

  async function sendInvite(photographerUserId: string) {
    setBusy(true);
    setStatus(null);
    try {
      const response = await authFetch("/api/organizations/me/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photographerUserId, roleTitle, message }),
      });
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!response.ok || payload.ok === false) {
        setStatus({ kind: "error", text: payload.message || "Couldn't send the invite. Please try again." });
        return;
      }
      setStatus({ kind: "ok", text: "Invite sent. They'll see it on their dashboard." });
      setInviting(null);
      setRoleTitle("");
      setMessage("");
      await onChanged();
    } catch {
      setStatus({ kind: "error", text: "Couldn't send the invite. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  async function remove(member: OrgTeamMember) {
    const label = memberName(member);
    const verb = member.status === "active" ? `Remove ${label} from your team?` : `Withdraw the invite to ${label}?`;
    if (!window.confirm(verb)) return;
    setStatus(null);
    const response = await authFetch(`/api/organizations/me/team?id=${encodeURIComponent(member.id)}`, { method: "DELETE" }).catch(() => null);
    if (!response?.ok) {
      setStatus({ kind: "error", text: "Couldn't update your team. Please try again." });
      return;
    }
    await onChanged();
  }

  return (
    <div className="grid gap-12">
      <div>
        <h3 className="field-label">Your photographers</h3>
        {team.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No photographers yet. Find one below and send an invite.</p>
        ) : (
          <ul className="mt-4 divide-y divide-ink/10 border-y border-ink/10">
            {team.map((member) => {
              const label = memberName(member);
              return (
                <li key={member.id} className="flex flex-wrap items-center gap-4 py-4">
                  <Avatar name={label} image={member.photographer.image} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/photographers/${member.photographer.id}`} className="font-display text-xl hover:text-bronze">
                      {label}
                    </Link>
                    <p className="text-xs text-muted">{member.roleTitle || member.photographer.profile?.servicesOffered || "Photographer"}</p>
                  </div>
                  <span
                    className={`border px-2.5 py-1 text-[0.6875rem] uppercase tracking-[0.14em] ${
                      member.status === "active" ? "border-[#3f6b4a]/40 text-[#3f6b4a]" : member.status === "declined" ? "border-[#a1392b]/40 text-[#a1392b]" : "border-ink/20 text-muted"
                    }`}
                  >
                    {STATUS_LABEL[member.status] ?? member.status}
                  </span>
                  <button type="button" onClick={() => void remove(member)} className="text-xs text-muted underline-offset-4 hover:text-[#a1392b] hover:underline">
                    {member.status === "active" ? "Remove" : member.status === "invited" ? "Withdraw" : "Clear"}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div>
        <label htmlFor="team-search" className="field-label">
          Hire photographers
        </label>
        <div className="relative">
          <Icon name="search" size={17} className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 text-muted" />
          <input
            id="team-search"
            className="field pl-7"
            placeholder="Search by name, specialty or city"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div role="status" aria-live="polite" className="mt-3 min-h-5 text-sm">
          {status ? <p className={status.kind === "ok" ? "text-[#3f6b4a]" : "text-[#a1392b]"}>{status.text}</p> : null}
        </div>

        {profiles === null ? (
          <p className="mt-2 text-sm text-muted">Loading photographers…</p>
        ) : results.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No photographers match “{query}”.</p>
        ) : (
          <ul className="mt-2 divide-y divide-ink/10 border-y border-ink/10">
            {results.map((profile) => {
              const id = profile.userId!;
              const label = profile.displayName?.trim() || profile.user?.name?.trim() || "Photographer";
              const state = taken.get(id);
              const open = inviting === id;
              return (
                <li key={id} className="py-4">
                  <div className="flex flex-wrap items-center gap-4">
                    <Avatar name={label} image={profile.user?.image} />
                    <div className="min-w-0 flex-1">
                      <Link href={`/photographers/${id}`} target="_blank" className="font-display text-xl hover:text-bronze">
                        {label}
                      </Link>
                      <p className="text-xs text-muted">
                        {[profile.servicesOffered, profile.user?.organization?.address].filter(Boolean).join(" · ") || "Photographer"}
                      </p>
                    </div>
                    {state === "active" || state === "invited" ? (
                      <span className="text-xs uppercase tracking-[0.14em] text-muted">{STATUS_LABEL[state]}</span>
                    ) : (
                      <Button size="sm" variant={open ? "primary" : "outline"} onClick={() => setInviting(open ? null : id)} aria-label={`Invite ${label}`}>
                        {open ? "Cancel" : "Invite"}
                      </Button>
                    )}
                  </div>
                  {open ? (
                    <div className="mt-5 grid gap-4 border-l-2 border-bronze pl-5">
                      <div>
                        <label htmlFor={`role-${id}`} className="field-label">
                          Role on your team
                        </label>
                        <input id={`role-${id}`} className="field" placeholder="e.g. Lead wedding photographer" value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} />
                      </div>
                      <div>
                        <label htmlFor={`msg-${id}`} className="field-label">
                          Message (optional)
                        </label>
                        <textarea
                          id={`msg-${id}`}
                          className="field min-h-24 resize-y"
                          placeholder="Tell them about the work, dates and rates."
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                        />
                      </div>
                      <div>
                        <Button size="sm" onClick={() => void sendInvite(id)} disabled={busy}>
                          {busy ? "Sending…" : `Send invite to ${label.split(" ")[0]}`}
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
