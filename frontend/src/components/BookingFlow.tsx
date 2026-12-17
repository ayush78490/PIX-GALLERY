"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Button from "@/components/Button";
import FadeImage from "@/components/FadeImage";
import Icon from "@/components/Icon";
import { Monogram } from "@/components/PhotographerCard";
import { authFetch, getSession, type AuthSession } from "@/lib/auth-client";
import { formatDate } from "@/lib/format";
import {
  DELIVERABLE_FIELDS,
  PLAN_TIERS,
  TIER_LABEL,
  deliverableLines,
  fetchPlans,
  formatInr,
  groupInr,
  parseInr,
  type Deliverables,
  type PlanTier,
  type PlansData,
} from "@/lib/plans";
import type { Photographer } from "@/lib/types";

type BookingFlowProps = {
  photographers: Photographer[];
  initialSlug?: string | null;
  /** A showcase photographer the visitor arrived from (not bookable through the platform). */
  showcaseRequest?: Photographer | null;
  /** Package picked on the profile: basic | advanced | luxury | custom. */
  initialPlan?: string | null;
};

const EVENT_TYPES = ["Wedding", "Editorial shoot", "Commercial campaign", "Private event", "Gala / corporate", "Portrait session", "Architecture", "Other"];
/** For photographers who haven't set up packages yet. */
const BUDGETS = ["Under ₹25,000", "₹25,000 – ₹50,000", "₹50,000 – ₹1,00,000", "₹1,00,000 – ₹2,50,000", "₹2,50,000+"];
const CUSTOM = "custom";
const STEPS = ["Photographer", "Occasion", "Package", "Contact", "Review"] as const;

const isTier = (value: string): value is PlanTier => (PLAN_TIERS as readonly string[]).includes(value);

type Form = {
  photographerSlug: string;
  eventType: string;
  date: string;
  location: string;
  /** A plan tier, "custom", or one of BUDGETS when the photographer has no packages. */
  packageChoice: string;
  customPrice: string;
  custom: Record<keyof Deliverables, string>;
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

const EMPTY_DELIVERABLES = Object.fromEntries(DELIVERABLE_FIELDS.map(({ key }) => [key, ""])) as Record<keyof Deliverables, string>;

export default function BookingFlow({ photographers: allPhotographers, initialSlug, showcaseRequest, initialPlan }: BookingFlowProps) {
  const initial = allPhotographers.find((p) => p.slug === initialSlug);
  const [step, setStep] = useState(initial ? 1 : 0);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [form, setForm] = useState<Form>({
    photographerSlug: initial?.slug ?? "",
    eventType: "",
    date: "",
    location: "",
    packageChoice: "",
    customPrice: "",
    custom: EMPTY_DELIVERABLES,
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

  // The chosen photographer's packages. undefined = loading, null = couldn't load.
  const [plansData, setPlansData] = useState<PlansData | null | undefined>(undefined);
  const [pendingPlan, setPendingPlan] = useState(initialPlan ?? null);
  const photographerUserId = photographer?.userId;
  useEffect(() => {
    if (!photographerUserId) return;
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset while the new photographer's plans load
    setPlansData(undefined);
    fetchPlans(photographerUserId).then((data) => {
      if (!active) return;
      setPlansData(data);
      const offered = new Set<string>((data?.plans ?? []).filter((p) => p.enabled && p.priceInr).map((p) => p.tier));
      setForm((prev) => {
        // Arriving from "Book Advanced" on a profile preselects that package, once.
        if (pendingPlan && (pendingPlan === CUSTOM || offered.has(pendingPlan))) return { ...prev, packageChoice: pendingPlan };
        // Switching photographer drops a package the new one doesn't offer.
        return isTier(prev.packageChoice) && !offered.has(prev.packageChoice) ? { ...prev, packageChoice: "" } : prev;
      });
      setPendingPlan(null);
    });
    return () => {
      active = false;
    };
    // pendingPlan is only read once, when the first photographer's plans arrive.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photographerUserId]);

  const plans = useMemo(() => (plansData?.plans ?? []).filter((p) => p.enabled && p.priceInr), [plansData]);
  const customMin = plansData?.custom.minPriceInr ?? null;
  const selectedPlan = isTier(form.packageChoice) ? plans.find((p) => p.tier === form.packageChoice) : undefined;
  const customPrice = parseInr(form.customPrice);
  const customLines = deliverableLines(
    Object.fromEntries(Object.entries(form.custom).map(([k, v]) => [k, v ? Number(v) : null])) as Deliverables,
  );
  const packageSummary = selectedPlan
    ? `${TIER_LABEL[selectedPlan.tier]} package · ${formatInr(selectedPlan.priceInr)}`
    : form.packageChoice === CUSTOM
      ? [`Custom · ${formatInr(customPrice)}`, customLines.map((l) => l.text).join(", ")].filter(Boolean).join("\n")
      : form.packageChoice
        ? `Budget: ${form.packageChoice}`
        : "";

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
      if (!form.packageChoice) next.packageChoice = plans.length ? "Choose a package, or request a custom booking." : "Select an approximate budget.";
      else if (form.packageChoice === CUSTOM) {
        if (!Number.isFinite(customPrice) || customPrice <= 0) next.customPrice = "Enter your budget in rupees, e.g. 40,000.";
        else if (customMin && customPrice < customMin) next.customPrice = `This photographer takes custom bookings from ${formatInr(customMin)}.`;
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
          package: selectedPlan
            ? { tier: selectedPlan.tier }
            : form.packageChoice === CUSTOM
              ? {
                  tier: CUSTOM,
                  priceInr: customPrice,
                  ...Object.fromEntries(Object.entries(form.custom).map(([k, v]) => [k, v ? Number(v) : null])),
                }
              : undefined,
          details: {
            eventType: form.eventType,
            location: form.location,
            ...(form.packageChoice && !selectedPlan && form.packageChoice !== CUSTOM ? { budget: form.packageChoice } : {}),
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
              <legend className="font-display text-4xl">Choose your package.</legend>
              {plansData === undefined ? (
                <p className="text-sm text-muted" aria-busy="true">
                  Loading {photographer?.name.split(" ")[0] ?? "the photographer"}&apos;s packages…
                </p>
              ) : (
                <div>
                  <p id="booking-packageChoice-label" className="field-label">
                    {plans.length ? "Package (prices in ₹ INR)" : "Budget range (₹ INR)"}
                  </p>
                  <div
                    id="booking-packageChoice"
                    tabIndex={-1}
                    role="radiogroup"
                    aria-labelledby="booking-packageChoice-label"
                    className={plans.length ? "mt-4 grid gap-3 md:grid-cols-2" : "mt-4 flex flex-wrap gap-2"}
                  >
                    {plans.length
                      ? [...plans.map((plan) => plan.tier as string), CUSTOM].map((choice) => {
                          const plan = plans.find((p) => p.tier === choice);
                          const active = form.packageChoice === choice;
                          const lines = plan ? deliverableLines(plan) : [];
                          return (
                            <button
                              key={choice}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => set("packageChoice", choice)}
                              className={`flex flex-col border p-5 text-left transition-colors duration-300 ${active ? "border-ink bg-ink text-ivory" : "border-ink/15 hover:border-ink"}`}
                            >
                              <span className="flex w-full items-baseline justify-between gap-4">
                                <span className="font-display text-2xl">{plan ? TIER_LABEL[plan.tier] : "Custom"}</span>
                                <span className="tabular font-display text-xl">
                                  {plan ? formatInr(plan.priceInr) : customMin ? `From ${formatInr(customMin)}` : "Your budget"}
                                </span>
                              </span>
                              <span className={`mt-2 text-sm ${active ? "text-ivory/70" : "text-muted"}`}>
                                {plan
                                  ? [lines.map((l) => l.text).join(" · "), plan.extras.join(" · ")].filter(Boolean).join(" · ") || plan.description || "See profile for details"
                                  : "Set your own budget and the photos and videos you need."}
                              </span>
                            </button>
                          );
                        })
                      : [...BUDGETS, CUSTOM].map((budget) => (
                          <button
                            key={budget}
                            type="button"
                            role="radio"
                            aria-checked={form.packageChoice === budget}
                            onClick={() => set("packageChoice", budget)}
                            className={chip(form.packageChoice === budget)}
                          >
                            {budget === CUSTOM ? "Custom amount" : budget}
                          </button>
                        ))}
                  </div>
                  {errorText("packageChoice")}

                  {selectedPlan?.description ? (
                    <p className="mt-6 whitespace-pre-line border-l-2 border-bronze pl-4 text-sm leading-relaxed text-ink/80">{selectedPlan.description}</p>
                  ) : null}

                  {form.packageChoice === CUSTOM ? (
                    <div className="mt-8 grid gap-8 border border-ink/10 bg-stone/50 p-5 md:p-7">
                      {plansData?.custom.note ? <p className="whitespace-pre-line text-sm leading-relaxed text-ink/80">{plansData.custom.note}</p> : null}
                      <div className="max-w-xs">
                        <label htmlFor="booking-customPrice" className="field-label">
                          Your budget (₹ INR)
                        </label>
                        <div className="relative">
                          <span className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true">
                            ₹
                          </span>
                          <input
                            id="booking-customPrice"
                            inputMode="numeric"
                            autoComplete="off"
                            value={form.customPrice}
                            onChange={(e) => set("customPrice", groupInr(e.target.value))}
                            placeholder={customMin ? customMin.toLocaleString("en-IN") : "40,000"}
                            aria-invalid={Boolean(errors.customPrice)}
                            aria-describedby={errors.customPrice ? "booking-customPrice-error" : undefined}
                            className="field pl-5"
                          />
                        </div>
                        {customMin ? <p className="mt-1 text-xs text-muted">Minimum {formatInr(customMin)}</p> : null}
                        {errorText("customPrice")}
                      </div>
                      <fieldset>
                        <legend className="field-label">What you need (optional)</legend>
                        <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-3">
                          {DELIVERABLE_FIELDS.map((field) => (
                            <div key={field.key}>
                              <label htmlFor={`booking-custom-${field.key}`} className="text-xs text-muted">
                                {field.label}
                                {field.key === "coverageHours" ? " (hours)" : ""}
                              </label>
                              <input
                                id={`booking-custom-${field.key}`}
                                inputMode="numeric"
                                className="field"
                                placeholder="—"
                                value={form.custom[field.key]}
                                onChange={(e) => set("custom", { ...form.custom, [field.key]: e.target.value.replace(/\D/g, "").slice(0, 6) })}
                              />
                            </div>
                          ))}
                        </div>
                      </fieldset>
                    </div>
                  ) : null}
                </div>
              )}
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
                  { label: "Package", value: packageSummary, step: 2 },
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
