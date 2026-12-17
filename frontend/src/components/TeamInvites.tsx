"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Button from "@/components/Button";
import { OrgLogo } from "@/components/OrganizationCard";
import { authFetch } from "@/lib/auth-client";

type Membership = {
  id: string;
  status: "invited" | "active" | string;
  roleTitle?: string | null;
  message?: string | null;
  organization: { id: string; orgName?: string | null; logo?: string | null; city?: string | null; tagline?: string | null };
};

/** Photographer dashboard section: event company invites to answer, and teams they're on. */
export default function TeamInvites({ variant = "page" }: { variant?: "page" | "panel" }) {
  const [items, setItems] = useState<Membership[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const response = await authFetch("/api/organizations/invites").catch(() => null);
    const payload = response?.ok ? ((await response.json()) as { data?: Membership[] }) : null;
    setItems(payload?.data ?? []);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the fetch resolves
    void load();
  }, [load]);

  async function respond(id: string, action: "accept" | "decline" | "leave") {
    if (action === "leave" && !window.confirm("Leave this team? The company will be notified.")) return;
    setBusy(id);
    setError(null);
    try {
      const response = await authFetch("/api/organizations/invites", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!response.ok || payload.ok === false) {
        setError(payload.message || "Couldn't update the invite.");
        return;
      }
      await load();
    } finally {
      setBusy(null);
    }
  }

  if (!items || items.length === 0) return null;

  const invites = items.filter((item) => item.status === "invited");
  const teams = items.filter((item) => item.status === "active");

  return (
    <section
      aria-labelledby="dash-teams"
      className={variant === "panel" ? "scroll-mt-24 border border-ink/10 bg-ivory p-5 md:p-6" : "mt-20"}
    >
      <h2 id="dash-teams" className={variant === "panel" ? "font-display text-2xl" : "font-display text-3xl"}>
        Event company <span className="serif-italic">teams</span>
      </h2>
      {error ? (
        <p role="alert" className="mt-4 text-sm text-[#a1392b]">
          {error}
        </p>
      ) : null}
      <ul className="mt-6 divide-y divide-ink/10 border-y border-ink/10">
        {[...invites, ...teams].map((item) => {
          const name = item.organization.orgName?.trim() || "Event company";
          return (
            <li key={item.id} className="flex flex-wrap items-start gap-4 py-5">
              <OrgLogo name={name} logo={item.organization.logo} className="h-11 w-11" />
              <div className="min-w-0 flex-1">
                <Link href={`/organizations/${item.organization.id}`} className="font-display text-xl hover:text-bronze">
                  {name}
                </Link>
                <p className="text-xs text-muted">
                  {item.status === "invited" ? "Invited you to join" : "You're on this team"}
                  {item.roleTitle ? ` as ${item.roleTitle}` : ""}
                  {item.organization.city ? ` · ${item.organization.city}` : ""}
                </p>
                {item.status === "invited" && item.message ? <p className="mt-3 whitespace-pre-line text-sm text-ink/75">“{item.message}”</p> : null}
              </div>
              <div className="flex gap-2">
                {item.status === "invited" ? (
                  <>
                    <Button size="sm" onClick={() => void respond(item.id, "accept")} disabled={busy === item.id}>
                      Accept
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => void respond(item.id, "decline")} disabled={busy === item.id}>
                      Decline
                    </Button>
                  </>
                ) : (
                  <button type="button" onClick={() => void respond(item.id, "leave")} disabled={busy === item.id} className="text-xs text-muted hover:text-[#a1392b]">
                    Leave team
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
