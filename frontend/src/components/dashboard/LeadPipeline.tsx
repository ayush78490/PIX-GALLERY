"use client";

import { useState } from "react";
import Icon from "@/components/Icon";
import { Avatar } from "@/components/dashboard/Widgets";
import { authFetch } from "@/lib/auth-client";
import { relativeDay, type StudioBooking } from "@/lib/dashboard";
import { TIER_LABEL, formatInr, type PlanTier } from "@/lib/plans";

const COLUMNS: { key: string; label: string; statuses: string[]; hint: string }[] = [
  { key: "new", label: "New enquiries", statuses: ["requested"], hint: "Reply, then confirm or decline" },
  { key: "booked", label: "Confirmed", statuses: ["confirmed"], hint: "Booked shoots" },
  { key: "done", label: "Completed", statuses: ["completed"], hint: "Delivered work" },
  { key: "closed", label: "Closed", statuses: ["declined", "cancelled"], hint: "Declined or cancelled" },
];

const ACTIONS: Record<string, { status: string; label: string; primary?: boolean; confirm?: string }[]> = {
  requested: [
    { status: "confirmed", label: "Confirm", primary: true },
    { status: "declined", label: "Decline", confirm: "Decline this enquiry? The client will be notified." },
  ],
  confirmed: [
    { status: "completed", label: "Mark completed", primary: true },
    { status: "cancelled", label: "Cancel", confirm: "Cancel this booking? The client will be notified." },
  ],
};

function packageText(booking: StudioBooking) {
  const tier = booking.planTier ? (booking.planTier === "custom" ? "Custom" : TIER_LABEL[booking.planTier as PlanTier] ?? booking.planTier) : null;
  const price = booking.priceInr ? formatInr(booking.priceInr) : booking.budget;
  return [tier, price].filter(Boolean).join(" · ");
}

/** Kanban of the photographer's bookings, from first enquiry to delivered. */
export default function LeadPipeline({ bookings, onChange }: { bookings: StudioBooking[]; onChange: (id: string, status: string) => void }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function move(booking: StudioBooking, action: { status: string; confirm?: string }) {
    if (action.confirm && !window.confirm(action.confirm)) return;
    setBusy(booking.id);
    setError(null);
    try {
      const response = await authFetch(`/api/bookings/${booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: action.status }),
      });
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!response.ok || payload.ok === false) {
        setError(payload.message || "Couldn't update the booking.");
        return;
      }
      onChange(booking.id, action.status);
    } catch {
      setError("Couldn't update the booking.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      {error ? (
        <p role="alert" className="mb-3 text-sm text-[#a1392b]">
          {error}
        </p>
      ) : null}
      <div className="no-scrollbar -mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-1 md:-mx-6 md:px-6 xl:mx-0 xl:grid xl:grid-cols-4 xl:overflow-visible xl:px-0">
        {COLUMNS.map((column) => {
          const items = bookings.filter((b) => column.statuses.includes(b.status));
          const total = items.reduce((sum, b) => sum + (b.priceInr ?? 0), 0);
          return (
            <section key={column.key} aria-label={column.label} className="flex w-72 shrink-0 snap-start flex-col bg-stone/70 p-3 xl:w-auto">
              <header className="flex items-baseline justify-between gap-2 px-1">
                <h3 className="text-sm font-semibold">
                  {column.label} <span className="tabular font-normal text-muted">{items.length}</span>
                </h3>
                {total > 0 && column.key !== "closed" ? <span className="tabular text-xs text-muted">{formatInr(total)}</span> : null}
              </header>
              <p className="px-1 text-[0.6875rem] text-muted">{column.hint}</p>
              <ul className="mt-3 grid max-h-[28rem] content-start gap-2 overflow-y-auto">
                {items.length === 0 ? <li className="border border-dashed border-ink/15 px-3 py-6 text-center text-xs text-muted">Empty</li> : null}
                {items.map((booking) => {
                  const name = booking.client.name || booking.client.email || "Guest enquiry";
                  const isOpen = openId === booking.id;
                  const pkg = packageText(booking);
                  return (
                    <li key={booking.id} className="border border-ink/10 bg-ivory">
                      <button
                        type="button"
                        onClick={() => setOpenId(isOpen ? null : booking.id)}
                        aria-expanded={isOpen}
                        className="flex w-full items-start gap-3 p-3 text-left"
                      >
                        <Avatar name={name} image={booking.client.image} size="h-8 w-8" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{name}</span>
                          <span className="block truncate text-xs text-muted">
                            {[booking.eventType, booking.scheduledStart ? relativeDay(booking.scheduledStart) : null].filter(Boolean).join(" · ") || "No date yet"}
                          </span>
                          {pkg ? <span className="tabular mt-1 block text-xs">{pkg}</span> : null}
                        </span>
                        {booking.status === "declined" || booking.status === "cancelled" ? (
                          <span className="text-[0.625rem] uppercase tracking-[0.12em] text-muted">{booking.status}</span>
                        ) : null}
                      </button>
                      {isOpen ? (
                        <div className="grid gap-3 border-t border-ink/10 p-3 text-xs">
                          <dl className="grid grid-cols-[5rem_1fr] gap-x-2 gap-y-1.5">
                            {booking.scheduledStart ? (
                              <>
                                <dt className="text-muted">Date</dt>
                                <dd>{new Date(booking.scheduledStart).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</dd>
                              </>
                            ) : null}
                            {booking.location ? (
                              <>
                                <dt className="text-muted">Location</dt>
                                <dd>{booking.location}</dd>
                              </>
                            ) : null}
                            {booking.deliverables ? (
                              <>
                                <dt className="text-muted">Wants</dt>
                                <dd>{booking.deliverables}</dd>
                              </>
                            ) : null}
                            {booking.client.email ? (
                              <>
                                <dt className="text-muted">Email</dt>
                                <dd className="break-all">
                                  <a href={`mailto:${booking.client.email}`} className="underline underline-offset-2">
                                    {booking.client.email}
                                  </a>
                                </dd>
                              </>
                            ) : null}
                            {booking.client.phone ? (
                              <>
                                <dt className="text-muted">Phone</dt>
                                <dd>
                                  <a href={`tel:${booking.client.phone.replace(/\s+/g, "")}`} className="underline underline-offset-2">
                                    {booking.client.phone}
                                  </a>
                                </dd>
                              </>
                            ) : null}
                          </dl>
                          {booking.message ? <p className="whitespace-pre-line border-l-2 border-bronze pl-2 leading-relaxed text-ink/80">{booking.message}</p> : null}
                          {ACTIONS[booking.status] ? (
                            <div className="flex flex-wrap gap-2">
                              {ACTIONS[booking.status].map((action) => (
                                <button
                                  key={action.status}
                                  type="button"
                                  disabled={busy === booking.id}
                                  onClick={() => void move(booking, action)}
                                  className={`inline-flex h-8 items-center gap-1.5 px-3 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] transition-colors disabled:opacity-50 ${
                                    action.primary ? "bg-ink text-ivory hover:bg-black" : "border border-ink/25 hover:border-ink"
                                  }`}
                                >
                                  {action.primary ? <Icon name="check" size={13} /> : null}
                                  {action.label}
                                </button>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
