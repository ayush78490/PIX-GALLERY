"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Button from "@/components/Button";
import FadeImage from "@/components/FadeImage";
import Icon from "@/components/Icon";
import { Monogram } from "@/components/PhotographerCard";
import { authFetch, getSession, type AuthSession } from "@/lib/auth-client";
import { formatDate } from "@/lib/format";
import type { Photographer } from "@/lib/types";

type BookingFlowProps = {
  photographers: Photographer[];
  initialSlug?: string | null;
  /** A showcase photographer the visitor arrived from (not bookable through the platform). */
  showcaseRequest?: Photographer | null;
};

const EVENT_TYPES = ["Wedding", "Editorial shoot", "Commercial campaign", "Private event", "Gala / corporate", "Portrait session", "Architecture", "Other"];
const BUDGETS = ["Under $1,000", "$1,000 – $2,500", "$2,500 – $5,000", "$5,000 – $10,000", "$10,000+"];
const CUSTOM_BUDGET = "Custom amount";

function parseAmount(value: string) {
  return Number(value.replace(/[^\d.]/g, ""));
}
const STEPS = ["Photographer", "Occasion", "Vision", "Contact", "Review"] as const;

type Form = {
  photographerSlug: string;
  eventType: string;
  date: string;
  location: string;
  budget: string;
  customBudget: string;
  message: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
};

type Errors = Partial<Record<keyof Form, string>>;

function todayISO() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
}

export default function BookingFlow({ photographers: allPhotographers, initialSlug, showcaseRequest }: BookingFlowProps) {
  const initial = allPhotographers.find((p) => p.slug === initialSlug);
  const [step, setStep] = useState(initial ? 1 : 0);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [form, setForm] = useState<Form>({
    photographerSlug: initial?.slug ?? "",
    eventType: "",
    date: "",
    location: "",
    budget: "",
    customBudget: "",
    message: "",
    contactName: "",
    contactEmail: "",
    contactPhone: "",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    getSession()
      .then((current) => {
        setSession(current);
        if (current?.user) {
          setForm((prev) => ({
            ...prev,
            contactName: prev.contactName || current.user?.name || "",
            contactEmail: prev.contactEmail || current.user?.email || "",
          }));
        }
      })
      .catch(() => setSession(null));
  }, []);

  // A photographer can't book themselves: drop the signed-in user from the list.
  const selfId = session?.user?.id ?? null;
  const photographers = useMemo(() => allPhotographers.filter((p) => !selfId || p.userId !== selfId), [allPhotographers, selfId]);
  const triedSelfBooking = Boolean(selfId && initial?.userId === selfId);

  useEffect(() => {
    if (triedSelfBooking) {
      setForm((prev) => ({ ...prev, photographerSlug: "" }));
      setStep(0);
    }
  }, [triedSelfBooking]);

  const photographer = useMemo(() => photographers.find((p) => p.slug === form.photographerSlug), [form.photographerSlug, photographers]);
  const budgetValue = form.budget === CUSTOM_BUDGET ? `$${parseAmount(form.customBudget).toLocaleString("en-US")}` : form.budget;

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  function validate(target: number): Errors {
    const next: Errors = {};
    if (target === 0 && !photographer) next.photographerSlug = "Choose a photographer to continue.";
    if (target === 1) {
      if (!form.eventType) next.eventType = "Select the type of occasion.";
      if (!form.date) next.date = "Choose a date.";
      else if (form.date < todayISO()) next.date = "The date must be in the future.";
      if (!form.location.trim()) next.location = "Tell us where it takes place.";
    }
    if (target === 2) {
      if (!form.budget) next.budget = "Select an approximate budget.";
      else if (form.budget === CUSTOM_BUDGET) {
        const amount = parseAmount(form.customBudget);
        if (!Number.isFinite(amount) || amount <= 0) next.customBudget = "Enter your budget as an amount, e.g. 1500.";
      }
      if (form.message.trim().length < 20) next.message = "A few sentences (20+ characters) helps the photographer prepare.";
    }
    if (target === 3) {
      if (!form.contactName.trim()) next.contactName = "Your name is required.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contactEmail.trim())) next.contactEmail = "Enter a valid email address.";
      if (form.contactPhone && !/^[+()\d\s.-]{6,}$/.test(form.contactPhone)) next.contactPhone = "Enter a valid phone number.";
    }
    return next;
  }

  function next() {
    const found = validate(step);
    setErrors(found);
    if (Object.keys(found).length === 0) {
      setStep((s) => Math.min(s + 1, STEPS.length - 1));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      const firstKey = Object.keys(found)[0];
      document.getElementById(`booking-${firstKey}`)?.focus();
    }
  }

  async function submit() {
    for (let i = 0; i < 4; i += 1) {
      const found = validate(i);
      if (Object.keys(found).length > 0) {
        setErrors(found);
        setStep(i);
        return;
      }
    }
    if (!photographer?.userId) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const response = await authFetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          photographerUserId: photographer.userId,
          clientUserId: session?.user?.id ?? null,
          scheduledStart: new Date(`${form.date}T12:00:00`).toISOString(),
          details: {
            eventType: form.eventType,
            location: form.location,
            budget: budgetValue,
            message: form.message,
            contactName: form.contactName,
            contactEmail: form.contactEmail,
            contactPhone: form.contactPhone,
          },
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!response.ok || payload.ok === false) {
        setSubmitError(payload.message ?? "We couldn't send your request. Please try again.");
        return;
      }
      setDone(true);
      window.dispatchEvent(new Event("pixgallery-notifications-changed"));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setSubmitError("We couldn't reach PixGallery. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done && photographer) {
    return (
      <div className="animate-fade mx-auto max-w-2xl py-10 text-center" role="status">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-ink">
          <Icon name="check" size={26} />
        </span>
        <h2 className="display-md mt-10">
          Request <span className="serif-italic">sent.</span>
        </h2>
        <p className="mx-auto mt-6 max-w-md text-muted">
          {photographer.name} has your enquiry for {formatDate(form.date)} in {form.location}. Expect a personal reply at{" "}
          <span className="text-ink">{form.contactEmail}</span>.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Button href={`/photographers/${photographer.slug}`} variant="outline">
            Back to {photographer.name.split(" ")[0]}
          </Button>
          <Button href="/galleries">Explore collections</Button>
        </div>
      </div>
    );
  }

  const errorText = (key: keyof Form) =>
    errors[key] ? (
      <p id={`booking-${key}-error`} className="mt-2 text-sm text-[#a1392b]">
        {errors[key]}
      </p>
    ) : null;

  const chip = (active: boolean) =>
    `border px-4 py-3 text-left text-sm transition-colors duration-300 ${active ? "border-ink bg-ink text-ivory" : "border-ink/15 hover:border-ink"}`;

  return (
    <div className="grid gap-14 lg:grid-cols-12">
      {/* Progress */}
      <nav aria-label="Booking progress" className="lg:col-span-3">
        <ol className="flex gap-2 lg:flex-col lg:gap-0">
          {STEPS.map((label, i) => {
            const state = i < step ? "done" : i === step ? "current" : "todo";
            return (
              <li key={label} className="flex-1 lg:flex-none">
                <button
                  type="button"
                  onClick={() => i < step && setStep(i)}
                  disabled={i >= step}
                  aria-current={state === "current" ? "step" : undefined}
                  className="group flex w-full flex-col gap-2 text-left disabled:cursor-default lg:flex-row lg:items-center lg:gap-4 lg:py-3"
                >
                  <span
                    className={`h-0.5 w-full transition-colors duration-500 lg:hidden ${state === "todo" ? "bg-ink/10" : "bg-ink"}`}
                    aria-hidden="true"
                  />
                  <span
                    className={`hidden h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs transition-colors duration-500 lg:flex ${
                      state === "current" ? "border-ink bg-ink text-ivory" : state === "done" ? "border-ink" : "border-ink/20 text-muted"
                    }`}
                  >
                    {state === "done" ? <Icon name="check" size={14} /> : i + 1}
                  </span>
                  <span className={`hidden text-sm sm:block ${state === "todo" ? "text-muted" : "text-ink"} ${state === "done" ? "group-hover:underline" : ""}`}>
                    {label}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <p className="mt-4 text-sm text-muted sm:hidden">
          Step {step + 1} of {STEPS.length} — {STEPS[step]}
        </p>
      </nav>

      <div className="lg:col-span-9">
        <div key={step} className="animate-fade">
          {step === 0 ? (
            <fieldset>
              <legend className="font-display text-4xl">Who would you like to work with?</legend>
              {triedSelfBooking ? (
                <p className="mt-6 border-l-2 border-bronze bg-stone px-5 py-4 text-sm leading-relaxed">
                  You can&apos;t book yourself. Choose another photographer below.
                </p>
              ) : null}
              {showcaseRequest ? (
                <p className="mt-6 border-l-2 border-bronze bg-stone px-5 py-4 text-sm leading-relaxed">
                  {`${showcaseRequest.name} is part of our editorial showcase and isn't taking bookings through PixGallery yet. Choose one of our member photographers below.`}
                </p>
              ) : null}
              {photographers.length === 0 ? (
                <div className="mt-8 border border-ink/10 p-8">
                  <p className="text-muted">No member photographers are accepting bookings right now. Please check back soon.</p>
                  <Link href="/photographers" className="mt-4 inline-block text-sm underline underline-offset-4">
                    Browse the roster
                  </Link>
                </div>
              ) : (
                <div className="mt-8 grid gap-4 sm:grid-cols-2" role="radiogroup" aria-labelledby="booking-photographerSlug" id="booking-photographerSlug" tabIndex={-1}>
                  {photographers.map((p) => {
                    const active = form.photographerSlug === p.slug;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => set("photographerSlug", p.slug)}
                        className={`flex items-center gap-4 border p-4 text-left transition-colors duration-300 ${active ? "border-ink bg-ink text-ivory" : "border-ink/15 hover:border-ink"}`}
                      >
                        <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full bg-stone">
                          {p.portrait ? <FadeImage src={p.portrait} alt="" sizes="64px" /> : <Monogram name={p.name} className="[&>span]:text-2xl" />}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-display text-2xl leading-tight">{p.name}</span>
                          <span className={`block truncate text-sm ${active ? "text-ivory/70" : "text-muted"}`}>
                            {p.specialty}
                            {p.location ? ` · ${p.location}` : ""}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              {errorText("photographerSlug")}
            </fieldset>
          ) : null}

          {step === 1 ? (
            <fieldset className="grid gap-10">
              <legend className="font-display text-4xl">Tell us about the occasion.</legend>
              <div>
                <p id="booking-eventType-label" className="field-label">
                  Event type
                </p>
                <div
                  id="booking-eventType"
                  tabIndex={-1}
                  role="radiogroup"
                  aria-labelledby="booking-eventType-label"
                  className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4"
                >
                  {EVENT_TYPES.map((type) => (
                    <button key={type} type="button" role="radio" aria-checked={form.eventType === type} onClick={() => set("eventType", type)} className={chip(form.eventType === type)}>
                      {type}
                    </button>
                  ))}
                </div>
                {errorText("eventType")}
              </div>
              <div className="grid gap-10 md:grid-cols-2">
                <div>
                  <label htmlFor="booking-date" className="field-label">
                    Event date
                  </label>
                  <input
                    id="booking-date"
                    type="date"
                    min={todayISO()}
                    value={form.date}
                    onChange={(e) => set("date", e.target.value)}
                    aria-invalid={Boolean(errors.date)}
                    aria-describedby={errors.date ? "booking-date-error" : undefined}
                    className="field"
                  />
                  {errorText("date")}
                </div>
                <div>
                  <label htmlFor="booking-location" className="field-label">
                    Location
                  </label>
                  <input
                    id="booking-location"
                    value={form.location}
                    onChange={(e) => set("location", e.target.value)}
                    placeholder="Villa Balbiano, Lake Como"
                    autoComplete="off"
                    aria-invalid={Boolean(errors.location)}
                    aria-describedby={errors.location ? "booking-location-error" : undefined}
                    className="field"
                  />
                  {errorText("location")}
                </div>
              </div>
            </fieldset>
          ) : null}

          {step === 2 ? (
            <fieldset className="grid gap-10">
              <legend className="font-display text-4xl">Share your vision.</legend>
              <div>
                <p id="booking-budget-label" className="field-label">
                  Budget range
                </p>
                <div id="booking-budget" tabIndex={-1} role="radiogroup" aria-labelledby="booking-budget-label" className="mt-4 flex flex-wrap gap-2">
                  {[...BUDGETS, CUSTOM_BUDGET].map((budget) => (
                    <button key={budget} type="button" role="radio" aria-checked={form.budget === budget} onClick={() => set("budget", budget)} className={chip(form.budget === budget)}>
                      {budget}
                    </button>
                  ))}
                </div>
                {errorText("budget")}
                {form.budget === CUSTOM_BUDGET ? (
                  <div className="mt-6 max-w-xs">
                    <label htmlFor="booking-customBudget" className="field-label">
                      Your budget (USD)
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true">
                        $
                      </span>
                      <input
                        id="booking-customBudget"
                        inputMode="decimal"
                        autoComplete="off"
                        autoFocus
                        value={form.customBudget}
                        onChange={(e) => set("customBudget", e.target.value)}
                        placeholder="1,500"
                        aria-invalid={Boolean(errors.customBudget)}
                        aria-describedby={errors.customBudget ? "booking-customBudget-error" : undefined}
                        className="field pl-4"
                      />
                    </div>
                    {errorText("customBudget")}
                  </div>
                ) : null}
              </div>
              <div>
                <label htmlFor="booking-message" className="field-label">
                  Requirements & message
                </label>
                <textarea
                  id="booking-message"
                  rows={6}
                  value={form.message}
                  onChange={(e) => set("message", e.target.value)}
                  placeholder="Guest count, the mood you're after, must-have moments, deliverables…"
                  aria-invalid={Boolean(errors.message)}
                  aria-describedby={errors.message ? "booking-message-error" : "booking-message-count"}
                  className="field resize-y leading-relaxed"
                  maxLength={2000}
                />
                <p id="booking-message-count" className="tabular mt-2 text-right text-xs text-muted">
                  {form.message.length} / 2000
                </p>
                {errorText("message")}
              </div>
            </fieldset>
          ) : null}

          {step === 3 ? (
            <fieldset className="grid gap-10">
              <legend className="font-display text-4xl">How can we reach you?</legend>
              {!session?.user ? (
                <p className="text-sm text-muted">
                  Have an account?{" "}
                  <Link href="/auth/login" className="text-ink underline underline-offset-4">
                    Sign in
                  </Link>{" "}
                  to track this request in your notifications.
                </p>
              ) : null}
              <div className="grid gap-10 md:grid-cols-2">
                <div>
                  <label htmlFor="booking-contactName" className="field-label">
                    Full name
                  </label>
                  <input id="booking-contactName" autoComplete="name" value={form.contactName} onChange={(e) => set("contactName", e.target.value)} aria-invalid={Boolean(errors.contactName)} className="field" />
                  {errorText("contactName")}
                </div>
                <div>
                  <label htmlFor="booking-contactEmail" className="field-label">
                    Email
                  </label>
                  <input id="booking-contactEmail" type="email" autoComplete="email" value={form.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} aria-invalid={Boolean(errors.contactEmail)} className="field" />
                  {errorText("contactEmail")}
                </div>
                <div>
                  <label htmlFor="booking-contactPhone" className="field-label">
                    Phone <span className="normal-case tracking-normal">(optional)</span>
                  </label>
                  <input id="booking-contactPhone" type="tel" autoComplete="tel" value={form.contactPhone} onChange={(e) => set("contactPhone", e.target.value)} aria-invalid={Boolean(errors.contactPhone)} className="field" />
                  {errorText("contactPhone")}
                </div>
              </div>
            </fieldset>
          ) : null}

          {step === 4 && photographer ? (
            <section aria-labelledby="review-title">
              <h2 id="review-title" className="font-display text-4xl">
                Review your <span className="serif-italic">request.</span>
              </h2>
              <dl className="mt-10 divide-y divide-ink/10 border-y border-ink/10">
                {[
                  { label: "Photographer", value: photographer.name, step: 0 },
                  { label: "Occasion", value: `${form.eventType} · ${formatDate(form.date)}`, step: 1 },
                  { label: "Location", value: form.location, step: 1 },
                  { label: "Budget", value: budgetValue, step: 2 },
                  { label: "Message", value: form.message, step: 2 },
                  { label: "Contact", value: [form.contactName, form.contactEmail, form.contactPhone].filter(Boolean).join(" · "), step: 3 },
                ].map((row) => (
                  <div key={row.label} className="grid gap-2 py-5 sm:grid-cols-[10rem_1fr_auto] sm:gap-6">
                    <dt className="eyebrow pt-1 text-muted">{row.label}</dt>
                    <dd className="whitespace-pre-line text-sm leading-relaxed">{row.value}</dd>
                    <dd>
                      <button type="button" onClick={() => setStep(row.step)} className="text-xs text-muted underline-offset-4 hover:text-ink hover:underline">
                        Edit
                      </button>
                    </dd>
                  </div>
                ))}
              </dl>
              {submitError ? (
                <p role="alert" className="mt-6 border-l-2 border-[#a1392b] bg-[#a1392b]/5 px-4 py-3 text-sm text-[#a1392b]">
                  {submitError}
                </p>
              ) : null}
            </section>
          ) : null}
        </div>

        <div className="mt-14 flex items-center justify-between gap-4 border-t border-ink/10 pt-8">
          {step > 0 ? (
            <button type="button" onClick={() => setStep((s) => s - 1)} className="flex items-center gap-2 text-sm text-muted hover:text-ink">
              <Icon name="arrowLeft" size={16} /> Back
            </button>
          ) : (
            <span />
          )}
          {step < STEPS.length - 1 ? (
            <Button onClick={next} disabled={step === 0 && photographers.length === 0}>
              Continue <Icon name="arrowRight" size={16} />
            </Button>
          ) : (
            <Button onClick={() => void submit()} disabled={submitting}>
              {submitting ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border border-ivory/30 border-t-ivory" aria-hidden="true" /> Sending…
                </>
              ) : (
                <>Send request</>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
