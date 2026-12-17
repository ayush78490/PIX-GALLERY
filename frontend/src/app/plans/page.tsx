"use client";

import { useCallback, useEffect, useState } from "react";
import Button from "@/components/Button";
import Container from "@/components/Container";
import Icon from "@/components/Icon";
import Loader from "@/components/Loader";
import { authFetch, getSession, type AuthSession } from "@/lib/auth-client";
import { toSlug } from "@/lib/format";
import {
  DELIVERABLE_FIELDS,
  PLAN_TIERS,
  TIER_LABEL,
  formatInr,
  groupInr,
  parseInr,
  type Deliverables,
  type PhotographerPlan,
  type PlanTier,
  type PlansData,
} from "@/lib/plans";

// Text fields while editing; converted to numbers on save.
type PlanForm = {
  tier: PlanTier;
  enabled: boolean;
  price: string;
  description: string;
  deliveryDays: string;
  extrasText: string;
} & Record<keyof Deliverables, string>;

type Form = { plans: PlanForm[]; customMin: string; customNote: string };

const TIER_HINT: Record<PlanTier, string> = {
  basic: "An entry package for small occasions.",
  advanced: "Your most-booked package.",
  luxury: "Full coverage, everything included.",
};

const num = (value: number | null | undefined) => (typeof value === "number" ? String(value) : "");

function toForm(data: PlansData): Form {
  return {
    plans: PLAN_TIERS.map((tier) => {
      const plan = data.plans.find((p) => p.tier === tier);
      return {
        tier,
        // A tier that was never saved starts switched off, so a half-filled page can still be saved.
        enabled: plan ? plan.enabled : false,
        price: plan?.priceInr ? plan.priceInr.toLocaleString("en-IN") : "",
        description: plan?.description ?? "",
        deliveryDays: num(plan?.deliveryDays),
        extrasText: (plan?.extras ?? []).join("\n"),
        coverageHours: num(plan?.coverageHours),
        photos: num(plan?.photos),
        videos: num(plan?.videos),
        editedPhotos: num(plan?.editedPhotos),
        rawPhotos: num(plan?.rawPhotos),
        rawVideos: num(plan?.rawVideos),
      };
    }),
    customMin: data.custom.minPriceInr ? data.custom.minPriceInr.toLocaleString("en-IN") : "",
    customNote: data.custom.note ?? "",
  };
}

const toNumber = (value: string) => (value.trim() ? parseInr(value) : null);

function toPayload(form: Form) {
  return {
    plans: form.plans.map((plan): Omit<PhotographerPlan, "tier"> & { tier: PlanTier } => ({
      tier: plan.tier,
      enabled: plan.enabled,
      priceInr: toNumber(plan.price),
      description: plan.description,
      deliveryDays: toNumber(plan.deliveryDays),
      extras: plan.extrasText.split("\n").map((e) => e.trim()).filter(Boolean),
      ...Object.fromEntries(DELIVERABLE_FIELDS.map(({ key }) => [key, toNumber(plan[key])])),
    })),
    customMinPriceInr: toNumber(form.customMin),
    customBookingNote: form.customNote,
  };
}

/** Client-side check matching the server's rules, so mistakes show next to the field. */
function validate(form: Form): string | null {
  const enabled = form.plans.filter((p) => p.enabled);
  for (const plan of enabled) {
    const price = parseInr(plan.price);
    if (!Number.isFinite(price) || price <= 0) return `Set a price for the ${TIER_LABEL[plan.tier]} plan, or switch it off.`;
  }
  const prices = enabled.map((p) => parseInr(p.price));
  if (prices.some((p, i) => i > 0 && p < prices[i - 1])) return "Prices should rise from Basic to Advanced to Luxury.";
  return null;
}

export default function PlansPage() {
  const [session, setSession] = useState<AuthSession | null | undefined>(undefined);
  const [form, setForm] = useState<Form | null>(null);
  const [saved, setSaved] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const apply = useCallback((data: PlansData) => {
    const next = toForm(data);
    setForm(next);
    setSaved(JSON.stringify(next));
  }, []);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const response = await authFetch("/api/plans/me");
      const payload = (await response.json().catch(() => ({}))) as { data?: PlansData; message?: string };
      if (!response.ok || !payload.data) {
        setLoadError(payload.message || "We couldn't load your plans.");
        return;
      }
      apply(payload.data);
    } catch {
      setLoadError("We couldn't load your plans.");
    }
  }, [apply]);

  useEffect(() => {
    getSession()
      .then((current) => {
        setSession(current);
        if (current?.user?.role === "photographer") void load();
      })
      .catch(() => setSession(null));
  }, [load]);

  const dirty = form !== null && JSON.stringify(form) !== saved;
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function updatePlan(tier: PlanTier, patch: Partial<PlanForm>) {
    setForm((prev) => (prev ? { ...prev, plans: prev.plans.map((p) => (p.tier === tier ? { ...p, ...patch } : p)) } : prev));
    setStatus(null);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!form) return;
    const problem = validate(form);
    if (problem) {
      setStatus({ kind: "error", text: problem });
      return;
    }
    setSaving(true);
    setStatus(null);
    try {
      const response = await authFetch("/api/plans/me", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPayload(form)),
      });
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; data?: PlansData; message?: string };
      if (!response.ok || payload.ok === false || !payload.data) {
        setStatus({ kind: "error", text: payload.message || "Couldn't save your plans. Please try again." });
        return;
      }
      apply(payload.data);
      setStatus({ kind: "ok", text: "Plans saved. They're live on your profile." });
    } catch {
      setStatus({ kind: "error", text: "Couldn't save your plans. Please try again." });
    } finally {
      setSaving(false);
    }
  }

  if (session === undefined || (session?.user?.role === "photographer" && !form && !loadError)) {
    return (
      <main className="flex-1 py-24">
        <Loader label="Loading your plans" />
      </main>
    );
  }

  if (session?.user?.role !== "photographer") {
    return (
      <main className="flex-1 pb-28">
        <Container size="narrow" className="pt-16 md:pt-24">
          <p className="eyebrow text-bronze">Plans & pricing</p>
          <h1 className="display-md mt-5">
            Packages are for <span className="serif-italic">photographers.</span>
          </h1>
          <p className="mt-6 max-w-xl text-muted">Photographers set up Basic, Advanced and Luxury packages here, priced in rupees, for clients to book.</p>
          <div className="mt-10 flex gap-3">
            {session?.user ? (
              <Button href="/auth/register?role=photographer">Become a photographer</Button>
            ) : (
              <Button href="/auth/login">Sign in</Button>
            )}
          </div>
        </Container>
      </main>
    );
  }

  if (!form) {
    return (
      <main className="flex-1 pb-28">
        <Container size="narrow" className="pt-16 text-center md:pt-24">
          <p role="alert" className="font-display text-3xl">
            {loadError}
          </p>
          <div className="mt-8">
            <Button onClick={() => void load()}>Try again</Button>
          </div>
        </Container>
      </main>
    );
  }

  const profileHref = `/photographers/${session.user.id ?? toSlug(session.user.name ?? "")}`;

  return (
    <main className="flex-1 pb-40">
      <Container size="wide" className="pt-16 md:pt-24">
        <header className="flex flex-col gap-8 border-b border-ink/10 pb-12 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow text-bronze">Plans & pricing</p>
            <h1 className="display-md mt-5">
              Your <span className="serif-italic">packages</span>
            </h1>
            <p className="mt-5 max-w-xl text-sm text-muted">
              Fill in what each package includes. Clients see the packages you switch on, and can book one directly or send a custom request. All prices are in Indian rupees (₹).
            </p>
          </div>
          <Button href={`${profileHref}#packages`} variant="outline">
            View on profile
          </Button>
        </header>

        <form onSubmit={(e) => void save(e)} noValidate>
          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {form.plans.map((plan) => {
              const id = (field: string) => `plan-${plan.tier}-${field}`;
              const priceValue = parseInr(plan.price);
              return (
                <section
                  key={plan.tier}
                  aria-labelledby={id("title")}
                  className={`flex flex-col border p-6 transition-colors md:p-8 ${plan.enabled ? "border-ink/20 bg-ivory" : "border-dashed border-ink/20 bg-stone/50"}`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 id={id("title")} className="font-display text-3xl">
                        {TIER_LABEL[plan.tier]}
                      </h2>
                      <p className="mt-1 text-xs text-muted">{TIER_HINT[plan.tier]}</p>
                    </div>
                    <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs uppercase tracking-[0.14em]">
                      <input
                        type="checkbox"
                        role="switch"
                        className="h-4 w-4 accent-[#181818]"
                        checked={plan.enabled}
                        onChange={(e) => updatePlan(plan.tier, { enabled: e.target.checked })}
                      />
                      {plan.enabled ? "On" : "Off"}
                    </label>
                  </div>

                  <fieldset disabled={!plan.enabled} className="mt-6 grid gap-5 disabled:opacity-50">
                    <div>
                      <label htmlFor={id("price")} className="field-label">
                        Price (₹ INR)
                      </label>
                      <div className="relative">
                        <span aria-hidden="true" className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 font-display text-2xl text-muted">
                          ₹
                        </span>
                        <input
                          id={id("price")}
                          inputMode="numeric"
                          className="field pl-6 font-display text-2xl"
                          placeholder={plan.tier === "basic" ? "25,000" : plan.tier === "advanced" ? "60,000" : "1,50,000"}
                          value={plan.price}
                          onChange={(e) => updatePlan(plan.tier, { price: groupInr(e.target.value) })}
                        />
                      </div>
                      {Number.isFinite(priceValue) && priceValue > 0 ? <p className="mt-1 text-xs text-muted">{formatInr(priceValue)} per booking</p> : null}
                    </div>

                    <div>
                      <label htmlFor={id("description")} className="field-label">
                        Description
                      </label>
                      <textarea
                        id={id("description")}
                        className="field min-h-20 resize-y"
                        placeholder="Who this package is for and what the day looks like."
                        value={plan.description}
                        onChange={(e) => updatePlan(plan.tier, { description: e.target.value })}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-x-4 gap-y-5">
                      {DELIVERABLE_FIELDS.map((field) => (
                        <div key={field.key}>
                          <label htmlFor={id(field.key)} className="field-label">
                            {field.label}
                            {field.key === "coverageHours" ? " (hrs)" : ""}
                          </label>
                          <input
                            id={id(field.key)}
                            inputMode="numeric"
                            className="field"
                            placeholder="—"
                            title={field.hint}
                            value={plan[field.key]}
                            onChange={(e) => updatePlan(plan.tier, { [field.key]: e.target.value.replace(/\D/g, "").slice(0, 6) })}
                          />
                        </div>
                      ))}
                      <div>
                        <label htmlFor={id("delivery")} className="field-label">
                          Delivery (days)
                        </label>
                        <input
                          id={id("delivery")}
                          inputMode="numeric"
                          className="field"
                          placeholder="—"
                          value={plan.deliveryDays}
                          onChange={(e) => updatePlan(plan.tier, { deliveryDays: e.target.value.replace(/\D/g, "").slice(0, 3) })}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor={id("extras")} className="field-label">
                        Also included
                      </label>
                      <textarea
                        id={id("extras")}
                        className="field min-h-20 resize-y"
                        placeholder={"Drone shots\nPrinted album\nSecond photographer"}
                        value={plan.extrasText}
                        onChange={(e) => updatePlan(plan.tier, { extrasText: e.target.value })}
                      />
                      <p className="mt-1 text-xs text-muted">One item per line.</p>
                    </div>
                  </fieldset>
                </section>
              );
            })}
          </div>

          <section aria-labelledby="custom-title" className="mt-14 grid gap-8 border border-ink/15 bg-stone/60 p-6 md:grid-cols-12 md:p-10">
            <div className="md:col-span-4">
              <p className="eyebrow text-bronze">Custom bookings</p>
              <h2 id="custom-title" className="mt-3 font-display text-3xl">
                Your <span className="serif-italic">terms</span>
              </h2>
              <p className="mt-3 text-sm text-muted">
                Clients who don&apos;t fit a package can propose their own budget and list the photos and videos they need.
              </p>
            </div>
            <div className="grid gap-6 md:col-span-8">
              <div className="max-w-xs">
                <label htmlFor="custom-min" className="field-label">
                  Minimum budget (₹ INR)
                </label>
                <div className="relative">
                  <span aria-hidden="true" className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 text-muted">
                    ₹
                  </span>
                  <input
                    id="custom-min"
                    inputMode="numeric"
                    className="field pl-5"
                    placeholder="No minimum"
                    value={form.customMin}
                    onChange={(e) => {
                      setForm({ ...form, customMin: groupInr(e.target.value) });
                      setStatus(null);
                    }}
                  />
                </div>
                <p className="mt-1 text-xs text-muted">Requests below this amount can&apos;t be sent.</p>
              </div>
              <div>
                <label htmlFor="custom-note" className="field-label">
                  What clients should know
                </label>
                <textarea
                  id="custom-note"
                  className="field min-h-24 resize-y"
                  placeholder="e.g. Travel outside Delhi NCR is charged separately. 50% advance confirms the date."
                  value={form.customNote}
                  onChange={(e) => {
                    setForm({ ...form, customNote: e.target.value });
                    setStatus(null);
                  }}
                />
              </div>
            </div>
          </section>

          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ink/10 bg-ivory/95 backdrop-blur">
            <Container size="wide" className="flex flex-wrap items-center justify-between gap-4 py-3">
              <div role="status" aria-live="polite" className="flex items-center gap-2 text-sm">
                {status ? (
                  <span className={status.kind === "ok" ? "flex items-center gap-2 text-[#3f6b4a]" : "text-[#a1392b]"}>
                    {status.kind === "ok" ? <Icon name="check" size={15} /> : null}
                    {status.text}
                  </span>
                ) : (
                  <span className="text-muted">{dirty ? "You have unsaved changes." : "All changes saved."}</span>
                )}
              </div>
              <Button type="submit" disabled={saving || !dirty}>
                {saving ? "Saving…" : "Save plans"}
              </Button>
            </Container>
          </div>
        </form>
      </Container>
    </main>
  );
}
