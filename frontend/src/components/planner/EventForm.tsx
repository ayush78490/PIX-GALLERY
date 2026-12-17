"use client";

import { useState, type FormEvent } from "react";
import Button from "@/components/Button";
import { fromDateInput, toDateInput, type PlannerEventDetail } from "@/lib/event-planning";

export type EventFormValues = {
  title: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  eventDate: string;
  endDate: string;
  location: string;
  description: string;
};

export function formValuesFrom(event?: Partial<PlannerEventDetail> | null): EventFormValues {
  return {
    title: event?.title ?? "",
    clientName: event?.clientName ?? "",
    clientEmail: event?.clientEmail ?? "",
    clientPhone: event?.clientPhone ?? "",
    eventDate: toDateInput(event?.eventDate ?? null),
    endDate: toDateInput(event?.endDate ?? null),
    location: event?.location ?? "",
    description: event?.description ?? "",
  };
}

/** Request body for POST / PATCH /api/planner/events. */
export function eventPayload(values: EventFormValues) {
  return {
    title: values.title,
    clientName: values.clientName,
    clientEmail: values.clientEmail,
    clientPhone: values.clientPhone,
    eventDate: fromDateInput(values.eventDate),
    endDate: fromDateInput(values.endDate),
    location: values.location,
    description: values.description,
  };
}

type EventFormProps = {
  initial: EventFormValues;
  submitLabel: string;
  /** Resolves to an error message, or null on success. */
  onSubmit: (values: EventFormValues) => Promise<string | null>;
  onCancel?: () => void;
};

export default function EventForm({ initial, submitLabel, onSubmit, onCancel }: EventFormProps) {
  const [values, setValues] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (key: keyof EventFormValues) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    setError(null);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (values.eventDate && values.endDate && values.endDate < values.eventDate) {
      setError("The event can't end before it starts.");
      return;
    }
    setSaving(true);
    setError(await onSubmit(values).catch(() => "Couldn't save the event. Please try again."));
    setSaving(false);
  }

  return (
    <form onSubmit={submit} className="grid gap-8" noValidate>
      <div>
        <label htmlFor="ev-title" className="field-label">
          Event name *
        </label>
        <input id="ev-title" className="field" placeholder="Sharma–Kapoor wedding" value={values.title} onChange={set("title")} required maxLength={160} />
      </div>

      <fieldset className="grid gap-6">
        <legend className="eyebrow mb-4 text-muted">Client</legend>
        <div className="grid gap-6 md:grid-cols-3">
          <div>
            <label htmlFor="ev-client" className="field-label">
              Name
            </label>
            <input id="ev-client" className="field" value={values.clientName} onChange={set("clientName")} maxLength={160} />
          </div>
          <div>
            <label htmlFor="ev-client-email" className="field-label">
              Email
            </label>
            <input id="ev-client-email" type="email" className="field" value={values.clientEmail} onChange={set("clientEmail")} maxLength={160} />
          </div>
          <div>
            <label htmlFor="ev-client-phone" className="field-label">
              Phone
            </label>
            <input id="ev-client-phone" type="tel" className="field" value={values.clientPhone} onChange={set("clientPhone")} maxLength={40} />
          </div>
        </div>
      </fieldset>

      <fieldset className="grid gap-6">
        <legend className="eyebrow mb-4 text-muted">When &amp; where</legend>
        <div className="grid gap-6 md:grid-cols-3">
          <div>
            <label htmlFor="ev-start" className="field-label">
              Starts
            </label>
            <input id="ev-start" type="date" className="field" value={values.eventDate} onChange={set("eventDate")} />
          </div>
          <div>
            <label htmlFor="ev-end" className="field-label">
              Ends <span className="normal-case tracking-normal">(multi-day events)</span>
            </label>
            <input id="ev-end" type="date" className="field" min={values.eventDate || undefined} value={values.endDate} onChange={set("endDate")} />
          </div>
          <div>
            <label htmlFor="ev-venue" className="field-label">
              Venue
            </label>
            <input id="ev-venue" className="field" placeholder="The Leela Palace, Udaipur" value={values.location} onChange={set("location")} maxLength={300} />
          </div>
        </div>
      </fieldset>

      <div>
        <label htmlFor="ev-notes" className="field-label">
          Notes for the crew
        </label>
        <textarea
          id="ev-notes"
          className="field min-h-28 resize-y"
          placeholder="Schedule, dress code, must-have shots…"
          value={values.description}
          onChange={set("description")}
          maxLength={4000}
        />
      </div>

      {error ? (
        <p role="alert" className="border-l-2 border-[#a1392b] bg-[#a1392b]/5 px-4 py-3 text-sm text-[#a1392b]">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={saving || !values.title.trim()}>
          {saving ? "Saving…" : submitLabel}
        </Button>
        {onCancel ? (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}
