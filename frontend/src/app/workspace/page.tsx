"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Button from "@/components/Button";
import Container from "@/components/Container";
import DrivePhotoPicker, { type PickablePhoto } from "@/components/DrivePhotoPicker";
import Icon from "@/components/Icon";
import Loader from "@/components/Loader";
import { OrgLogo } from "@/components/OrganizationCard";
import RepeatableList from "@/components/workspace/RepeatableList";
import TeamManager from "@/components/workspace/TeamManager";
import { fetchDriveListing } from "@/lib/api";
import { authFetch, getSession, type AuthSession } from "@/lib/auth-client";
import { driveImage, parseDriveFolderId } from "@/lib/images";
import { EVENT_TYPE_SUGGESTIONS, type ApiOrganization } from "@/lib/organizations";
import { resizeImageToDataUrl } from "@/lib/resize-image";

// ───────────────────────── Form model ─────────────────────────

type FacilityForm = { name: string; description: string };
type EquipmentForm = { name: string; category: string; description: string; quantity: string };
type StepForm = { title: string; description: string; duration: string };
type PlanForm = { name: string; price: string; priceUnit: string; description: string; featuresText: string; highlighted: boolean };

type WorkspaceForm = {
  orgName: string;
  tagline: string;
  description: string;
  logo: string | null;
  contactEmail: string;
  contactPhone: string;
  website: string;
  address: string;
  city: string;
  foundedYear: string;
  eventTypes: string[];
  visibility: "public" | "private";
  portfolioDriveLink: string;
  facilities: FacilityForm[];
  equipment: EquipmentForm[];
  workflowSteps: StepForm[];
  pricingPlans: PlanForm[];
};

function toForm(org: ApiOrganization): WorkspaceForm {
  return {
    orgName: org.orgName ?? "",
    tagline: org.tagline ?? "",
    description: org.description ?? "",
    logo: org.logo ?? null,
    contactEmail: org.contactEmail ?? "",
    contactPhone: org.contactPhone ?? "",
    website: org.website ?? "",
    address: org.address ?? "",
    city: org.city ?? "",
    foundedYear: org.foundedYear ? String(org.foundedYear) : "",
    eventTypes: org.eventTypes ?? [],
    visibility: org.visibility === "private" ? "private" : "public",
    portfolioDriveLink: org.portfolioDriveFolderId ? `https://drive.google.com/drive/folders/${org.portfolioDriveFolderId}` : "",
    facilities: org.facilities.map((f) => ({ name: f.name, description: f.description ?? "" })),
    equipment: org.equipment.map((e) => ({
      name: e.name,
      category: e.category ?? "",
      description: e.description ?? "",
      quantity: e.quantity ? String(e.quantity) : "",
    })),
    workflowSteps: org.workflowSteps.map((s) => ({ title: s.title, description: s.description ?? "", duration: s.duration ?? "" })),
    pricingPlans: org.pricingPlans.map((p) => ({
      name: p.name,
      price: p.price ?? "",
      priceUnit: p.priceUnit ?? "",
      description: p.description ?? "",
      featuresText: p.features.join("\n"),
      highlighted: Boolean(p.highlighted),
    })),
  };
}

function toPayload(form: WorkspaceForm) {
  return {
    ...form,
    foundedYear: form.foundedYear.trim() ? Number(form.foundedYear) : null,
    // Untitled rows are drafts: skip them rather than failing the whole save.
    facilities: form.facilities.filter((f) => f.name.trim()),
    equipment: form.equipment.filter((e) => e.name.trim()).map((e) => ({ ...e, quantity: e.quantity.trim() ? Number(e.quantity) : null })),
    workflowSteps: form.workflowSteps.filter((s) => s.title.trim()),
    pricingPlans: form.pricingPlans
      .filter((p) => p.name.trim())
      .map(({ featuresText, ...plan }) => ({ ...plan, features: featuresText.split("\n").map((f) => f.trim()).filter(Boolean) })),
  };
}

const SECTIONS = [
  { id: "basics", label: "Company" },
  { id: "work", label: "Event work" },
  { id: "facilities", label: "Facilities" },
  { id: "instruments", label: "Instruments" },
  { id: "workflow", label: "Workflow" },
  { id: "pricing", label: "Pricing plans" },
  { id: "team", label: "Photographers" },
];

// ───────────────────────── Small pieces ─────────────────────────

function Panel({ id, title, accent, description, children }: { id: string; title: string; accent: string; description: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-28 border-t border-ink/10 py-14">
      <h2 id={`${id}-title`} className="font-display text-3xl md:text-4xl">
        {title} <span className="serif-italic">{accent}</span>
      </h2>
      <p className="mt-3 max-w-xl text-sm text-muted">{description}</p>
      <div className="mt-8">{children}</div>
    </section>
  );
}

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      {children}
      {hint ? <p className="mt-2 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

// ───────────────────────── Page ─────────────────────────

export default function WorkspacePage() {
  const [session, setSession] = useState<AuthSession | null | undefined>(undefined);
  const [workspace, setWorkspace] = useState<ApiOrganization | null>(null);
  const [form, setForm] = useState<WorkspaceForm | null>(null);
  const [saved, setSaved] = useState<string>("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [customType, setCustomType] = useState("");
  const [coverOpen, setCoverOpen] = useState(false);
  const [coverPhotos, setCoverPhotos] = useState<PickablePhoto[] | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);

  const applyWorkspace = useCallback((org: ApiOrganization) => {
    const next = toForm(org);
    setWorkspace(org);
    setForm(next);
    setSaved(JSON.stringify(next));
  }, []);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const response = await authFetch("/api/organizations/me");
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; data?: ApiOrganization; message?: string };
      if (!response.ok || !payload.data) {
        setLoadError(payload.message || "We couldn't load your workspace.");
        return;
      }
      applyWorkspace(payload.data);
    } catch {
      setLoadError("We couldn't load your workspace.");
    }
  }, [applyWorkspace]);

  // Refreshes only the team, so unsaved edits elsewhere on the page are kept.
  const reloadTeam = useCallback(async () => {
    const response = await authFetch("/api/organizations/me").catch(() => null);
    const payload = response?.ok ? ((await response.json()) as { data?: ApiOrganization }) : null;
    if (payload?.data) {
      setWorkspace((current) => (current ? { ...current, photographers: payload.data!.photographers } : payload.data!));
    }
  }, []);

  useEffect(() => {
    getSession()
      .then((current) => {
        setSession(current);
        if (current?.user?.role === "organization") void load();
      })
      .catch(() => setSession(null));
  }, [load]);

  // Dashboard links such as /workspace#team land here before the form exists; scroll once it renders.
  const formReady = form !== null;
  useEffect(() => {
    if (!formReady) return;
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, [formReady]);

  const dirty = form !== null && JSON.stringify(form) !== saved;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = useCallback(<K extends keyof WorkspaceForm>(key: K, value: WorkspaceForm[K]) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setStatus(null);
  }, []);

  const portfolioFolderId = form ? parseDriveFolderId(form.portfolioDriveLink) : null;
  const portfolioLinkInvalid = Boolean(form?.portfolioDriveLink.trim()) && !portfolioFolderId;
  const typeOptions = useMemo(
    () => Array.from(new Set([...EVENT_TYPE_SUGGESTIONS, ...(form?.eventTypes ?? [])])),
    [form?.eventTypes],
  );

  async function put(body: unknown) {
    const response = await authFetch("/api/organizations/me", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; data?: ApiOrganization; message?: string };
    if (!response.ok || payload.ok === false || !payload.data) {
      throw new Error(payload.message || "Couldn't save your workspace. Please try again.");
    }
    return payload.data;
  }

  async function handleSave(event?: React.FormEvent) {
    event?.preventDefault();
    if (!form) return;
    if (!form.orgName.trim()) {
      setStatus({ kind: "error", text: "Add your company name before saving." });
      document.getElementById("org-name")?.focus();
      return;
    }
    if (portfolioLinkInvalid) {
      setStatus({ kind: "error", text: "The portfolio link doesn't look like a Google Drive folder link." });
      return;
    }
    setSaving(true);
    setStatus(null);
    try {
      applyWorkspace(await put(toPayload(form)));
      window.dispatchEvent(new Event("pixgallery-auth-changed"));
      setStatus({ kind: "ok", text: "Workspace saved." });
    } catch (error) {
      setStatus({ kind: "error", text: error instanceof Error ? error.message : "Couldn't save your workspace." });
    } finally {
      setSaving(false);
    }
  }

  async function handleLogo(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatus({ kind: "error", text: "Please choose an image file for your logo." });
      return;
    }
    try {
      set("logo", await resizeImageToDataUrl(file, 320));
    } catch {
      setStatus({ kind: "error", text: "We couldn't read that image." });
    }
  }

  async function openCoverPicker() {
    setCoverOpen(true);
    setCoverError(null);
    const folderId = workspace?.portfolioDriveFolderId;
    if (!folderId) {
      setCoverPhotos([]);
      return;
    }
    setCoverPhotos(null);
    const listing = await fetchDriveListing(folderId);
    if (!listing) {
      setCoverError("We couldn't load your Drive folder. Try again in a moment.");
      setCoverPhotos([]);
      return;
    }
    setCoverPhotos(listing.images.map((image) => ({ id: image.id, alt: image.name, width: image.width, height: image.height })));
  }

  async function saveCover(fileId: string | null) {
    try {
      const org = await put({ coverDriveFileId: fileId });
      // Keep unsaved edits: only take the cover from the response.
      setWorkspace((current) => (current ? { ...current, coverDriveFileId: org.coverDriveFileId } : org));
      setCoverOpen(false);
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "Couldn't save the cover.";
    }
  }

  // ───────────── Gate states ─────────────

  if (session === undefined || (session?.user?.role === "organization" && !form && !loadError)) {
    return (
      <main className="flex-1 py-24">
        <Loader label="Loading your workspace" />
      </main>
    );
  }

  if (!session?.user || session.user.role !== "organization") {
    return (
      <main className="flex-1 pb-28">
        <Container size="narrow" className="pt-16 md:pt-24">
          <p className="eyebrow text-bronze">Event company workspace</p>
          <h1 className="display-md mt-5">
            Plan events? <span className="serif-italic">Show the world how.</span>
          </h1>
          <p className="mt-6 max-w-xl text-muted">
            An event company page shows your past events, facilities, instruments, workflow and pricing plans, and lets you hire PixGallery photographers for your team.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            {session?.user ? (
              <Button href="/auth/register?role=organization">Set up an event company</Button>
            ) : (
              <>
                <Button href="/auth/register?role=organization">Create a company account</Button>
                <Button href="/auth/login" variant="outline">
                  Sign in
                </Button>
              </>
            )}
          </div>
          {session?.user?.role === "photographer" ? (
            <p className="mt-6 text-sm text-muted">Photographer accounts can&apos;t become company accounts. Sign up separately with your company email.</p>
          ) : null}
        </Container>
      </main>
    );
  }

  if (!form || !workspace) {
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

  const coverId = workspace.coverDriveFileId;

  return (
    <main className="flex-1 pb-40">
      <Container className="pt-16 md:pt-24">
        <header className="flex flex-col gap-8 border-b border-ink/10 pb-12 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow text-bronze">Event company workspace</p>
            <h1 className="display-md mt-5">
              {form.orgName || "Your company"} <span className="serif-italic">workspace</span>
            </h1>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button href={`/organizations/${workspace.id}`} variant="outline">
              View public page
            </Button>
            <Button href="/events/new" variant="outline">
              New event gallery
            </Button>
          </div>
        </header>

        <div className="grid gap-12 lg:grid-cols-[200px_1fr] lg:gap-16">
          <nav aria-label="Workspace sections" className="hidden lg:block">
            <ul className="sticky top-28 mt-14 grid gap-1 text-sm">
              {SECTIONS.map((section) => (
                <li key={section.id}>
                  <a href={`#${section.id}`} className="block py-1.5 text-muted transition-colors hover:text-ink">
                    {section.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <form onSubmit={(e) => void handleSave(e)} noValidate>
            <Panel id="basics" title="The" accent="company" description="How your company appears in the event planner directory and at the top of your page.">
              <div className="grid gap-6">
                <div className="flex items-center gap-5">
                  <OrgLogo name={form.orgName || "C"} logo={form.logo} className="h-20 w-20" />
                  <div className="flex flex-wrap gap-4 text-xs font-semibold uppercase tracking-[0.2em]">
                    <label className="cursor-pointer underline-offset-4 hover:underline focus-within:underline">
                      {form.logo ? "Change logo" : "Upload logo"}
                      <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void handleLogo(e)} />
                    </label>
                    {form.logo ? (
                      <button type="button" className="uppercase text-muted underline-offset-4 hover:underline" onClick={() => set("logo", null)}>
                        Remove
                      </button>
                    ) : null}
                  </div>
                </div>
                <div className="grid gap-6 md:grid-cols-2">
                  <Field id="org-name" label="Company name *">
                    <input id="org-name" className="field" value={form.orgName} onChange={(e) => set("orgName", e.target.value)} required />
                  </Field>
                  <Field id="org-tagline" label="Tagline">
                    <input id="org-tagline" className="field" placeholder="Weddings and celebrations across Rajasthan" value={form.tagline} onChange={(e) => set("tagline", e.target.value)} />
                  </Field>
                </div>
                <Field id="org-about" label="About">
                  <textarea
                    id="org-about"
                    className="field min-h-36 resize-y"
                    placeholder="Your story, the events you specialise in, and what sets you apart."
                    value={form.description}
                    onChange={(e) => set("description", e.target.value)}
                  />
                </Field>

                <fieldset>
                  <legend className="field-label">Events you plan</legend>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {typeOptions.map((type) => {
                      const on = form.eventTypes.includes(type);
                      return (
                        <button
                          key={type}
                          type="button"
                          aria-pressed={on}
                          onClick={() => set("eventTypes", on ? form.eventTypes.filter((t) => t !== type) : [...form.eventTypes, type])}
                          className={`border px-3 py-1.5 text-xs transition-colors ${on ? "border-ink bg-ink text-ivory" : "border-ink/20 hover:border-ink"}`}
                        >
                          {type}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-3 flex max-w-sm gap-2">
                    <input
                      aria-label="Add another event type"
                      className="field"
                      placeholder="Add another type"
                      value={customType}
                      onChange={(e) => setCustomType(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          const value = customType.trim();
                          if (value && !form.eventTypes.includes(value)) set("eventTypes", [...form.eventTypes, value]);
                          setCustomType("");
                        }
                      }}
                    />
                  </div>
                </fieldset>

                <div className="grid gap-6 md:grid-cols-2">
                  <Field id="org-city" label="City">
                    <input id="org-city" className="field" value={form.city} onChange={(e) => set("city", e.target.value)} />
                  </Field>
                  <Field id="org-address" label="Address">
                    <input id="org-address" className="field" value={form.address} onChange={(e) => set("address", e.target.value)} />
                  </Field>
                  <Field id="org-email" label="Public contact email" hint="Enquiry buttons on your page email this address.">
                    <input id="org-email" type="email" className="field" value={form.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} />
                  </Field>
                  <Field id="org-phone" label="Phone">
                    <input id="org-phone" type="tel" className="field" value={form.contactPhone} onChange={(e) => set("contactPhone", e.target.value)} />
                  </Field>
                  <Field id="org-website" label="Website">
                    <input id="org-website" inputMode="url" className="field" value={form.website} onChange={(e) => set("website", e.target.value)} />
                  </Field>
                  <Field id="org-founded" label="Founded in">
                    <input
                      id="org-founded"
                      inputMode="numeric"
                      className="field"
                      placeholder="2015"
                      value={form.foundedYear}
                      onChange={(e) => set("foundedYear", e.target.value.replace(/\D/g, "").slice(0, 4))}
                    />
                  </Field>
                </div>
                <label className="flex items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 accent-[#181818]"
                    checked={form.visibility === "public"}
                    onChange={(e) => set("visibility", e.target.checked ? "public" : "private")}
                  />
                  <span>
                    Listed publicly
                    <span className="block text-xs text-muted">When off, your page is hidden from the directory and visitors.</span>
                  </span>
                </label>
              </div>
            </Panel>

            <Panel
              id="work"
              title="Event"
              accent="work"
              description="Photos of past events from a Google Drive folder. Event galleries you publish from this account also appear on your page."
            >
              <Field id="org-portfolio" label="Google Drive folder">
                <input
                  id="org-portfolio"
                  className="field"
                  inputMode="url"
                  placeholder="https://drive.google.com/drive/folders/…"
                  value={form.portfolioDriveLink}
                  onChange={(e) => set("portfolioDriveLink", e.target.value)}
                  aria-invalid={portfolioLinkInvalid}
                  aria-describedby="org-portfolio-help"
                />
              </Field>
              <p id="org-portfolio-help" className={`mt-2 text-sm ${portfolioLinkInvalid ? "text-[#a1392b]" : "text-muted"}`}>
                {portfolioLinkInvalid
                  ? "That doesn't look like a Google Drive folder link."
                  : "In Drive: Share → General access → “Anyone with the link” (Viewer), then paste the link. Leave empty to remove."}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-6">
                <div className="relative aspect-[16/7] w-full max-w-sm overflow-hidden bg-stone">
                  {coverId ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={driveImage(coverId, 800)} alt="Current cover" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <span className="absolute inset-0 flex items-center justify-center text-xs text-muted">Automatic: first photo in the folder</span>
                  )}
                </div>
                <Button variant="outline" size="sm" onClick={() => void openCoverPicker()} disabled={!workspace.portfolioDriveFolderId}>
                  <Icon name="images" size={15} /> Choose cover
                </Button>
                {!workspace.portfolioDriveFolderId ? <p className="text-xs text-muted">Save a Drive folder first to choose a cover.</p> : null}
              </div>
              <p className="mt-8 text-sm">
                <Link href="/events/new" className="underline underline-offset-4">
                  Publish an event gallery
                </Link>{" "}
                <span className="text-muted">to add a full event with its own page.</span>
              </p>
            </Panel>

            <Panel id="facilities" title="Facilities &" accent="services" description="Venues, studios, catering, décor, transport: everything you provide.">
              <RepeatableList
                items={form.facilities}
                onChange={(items) => set("facilities", items)}
                create={() => ({ name: "", description: "" })}
                noun="facility"
                emptyText="No facilities yet."
                renderItem={(item, update, index) => (
                  <>
                    <Field id={`facility-name-${index}`} label="Name">
                      <input id={`facility-name-${index}`} className="field" placeholder="Banquet hall for 500 guests" value={item.name} onChange={(e) => update({ name: e.target.value })} />
                    </Field>
                    <Field id={`facility-desc-${index}`} label="Description">
                      <textarea id={`facility-desc-${index}`} className="field min-h-20 resize-y" value={item.description} onChange={(e) => update({ description: e.target.value })} />
                    </Field>
                  </>
                )}
              />
            </Panel>

            <Panel id="instruments" title="Instruments &" accent="equipment" description="Cameras, lighting, sound, staging, drones. Entries with the same category are grouped together.">
              <RepeatableList
                items={form.equipment}
                onChange={(items) => set("equipment", items)}
                create={() => ({ name: "", category: form.equipment.at(-1)?.category ?? "", description: "", quantity: "" })}
                noun="instrument"
                emptyText="No instruments yet."
                renderItem={(item, update, index) => (
                  <>
                    <div className="grid gap-4 md:grid-cols-[1fr_1fr_120px]">
                      <Field id={`eq-name-${index}`} label="Name">
                        <input id={`eq-name-${index}`} className="field" placeholder="Sony FX6" value={item.name} onChange={(e) => update({ name: e.target.value })} />
                      </Field>
                      <Field id={`eq-cat-${index}`} label="Category">
                        <input id={`eq-cat-${index}`} className="field" placeholder="Cameras" list="equipment-categories" value={item.category} onChange={(e) => update({ category: e.target.value })} />
                      </Field>
                      <Field id={`eq-qty-${index}`} label="Quantity">
                        <input
                          id={`eq-qty-${index}`}
                          inputMode="numeric"
                          className="field"
                          value={item.quantity}
                          onChange={(e) => update({ quantity: e.target.value.replace(/\D/g, "").slice(0, 5) })}
                        />
                      </Field>
                    </div>
                    <Field id={`eq-desc-${index}`} label="Notes">
                      <input id={`eq-desc-${index}`} className="field" value={item.description} onChange={(e) => update({ description: e.target.value })} />
                    </Field>
                  </>
                )}
              />
              <datalist id="equipment-categories">
                {Array.from(new Set(["Cameras", "Lenses", "Lighting", "Sound", "Drones", "Staging", "Video", ...form.equipment.map((e) => e.category).filter(Boolean)])).map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Panel>

            <Panel id="workflow" title="How you" accent="work" description="The steps of an event with you, in order, from first call to delivery.">
              <RepeatableList
                items={form.workflowSteps}
                onChange={(items) => set("workflowSteps", items)}
                create={() => ({ title: "", description: "", duration: "" })}
                noun="step"
                emptyText="No workflow steps yet. Try: Consultation → Planning → Event day → Delivery."
                renderItem={(item, update, index) => (
                  <>
                    <div className="grid gap-4 md:grid-cols-[1fr_200px]">
                      <Field id={`step-title-${index}`} label="Step">
                        <input id={`step-title-${index}`} className="field" placeholder="Consultation" value={item.title} onChange={(e) => update({ title: e.target.value })} />
                      </Field>
                      <Field id={`step-dur-${index}`} label="Takes">
                        <input id={`step-dur-${index}`} className="field" placeholder="1–2 days" value={item.duration} onChange={(e) => update({ duration: e.target.value })} />
                      </Field>
                    </div>
                    <Field id={`step-desc-${index}`} label="What happens">
                      <textarea id={`step-desc-${index}`} className="field min-h-20 resize-y" value={item.description} onChange={(e) => update({ description: e.target.value })} />
                    </Field>
                  </>
                )}
              />
            </Panel>

            <Panel id="pricing" title="Pricing" accent="plans" description="Packages clients can compare. Describe what each covers and list what's included.">
              <RepeatableList
                items={form.pricingPlans}
                onChange={(items) => set("pricingPlans", items)}
                create={() => ({ name: "", price: "", priceUnit: "per event", description: "", featuresText: "", highlighted: false })}
                noun="plan"
                max={12}
                emptyText="No pricing plans yet."
                renderItem={(item, update, index) => (
                  <>
                    <div className="grid gap-4 md:grid-cols-[1fr_180px_160px]">
                      <Field id={`plan-name-${index}`} label="Plan name">
                        <input id={`plan-name-${index}`} className="field" placeholder="Signature" value={item.name} onChange={(e) => update({ name: e.target.value })} />
                      </Field>
                      <Field id={`plan-price-${index}`} label="Price">
                        <input id={`plan-price-${index}`} className="field" placeholder="₹1,50,000" value={item.price} onChange={(e) => update({ price: e.target.value })} />
                      </Field>
                      <Field id={`plan-unit-${index}`} label="Per">
                        <input id={`plan-unit-${index}`} className="field" placeholder="per event" value={item.priceUnit} onChange={(e) => update({ priceUnit: e.target.value })} />
                      </Field>
                    </div>
                    <Field id={`plan-desc-${index}`} label="Description">
                      <textarea
                        id={`plan-desc-${index}`}
                        className="field min-h-24 resize-y"
                        placeholder="Who this plan is for and what it covers."
                        value={item.description}
                        onChange={(e) => update({ description: e.target.value })}
                      />
                    </Field>
                    <Field id={`plan-features-${index}`} label="What's included" hint="One item per line.">
                      <textarea
                        id={`plan-features-${index}`}
                        className="field min-h-28 resize-y"
                        placeholder={"2 photographers, 8 hours\nDrone coverage\n300 edited photos"}
                        value={item.featuresText}
                        onChange={(e) => update({ featuresText: e.target.value })}
                      />
                    </Field>
                    <label className="flex items-center gap-3 text-sm">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-[#181818]"
                        checked={item.highlighted}
                        onChange={(e) =>
                          // Only one plan is highlighted at a time.
                          set(
                            "pricingPlans",
                            form.pricingPlans.map((plan, i) => ({ ...plan, highlighted: i === index ? e.target.checked : e.target.checked ? false : plan.highlighted })),
                          )
                        }
                      />
                      Highlight as most popular
                    </label>
                  </>
                )}
              />
            </Panel>

            <Panel id="team" title="Your" accent="photographers" description="Invite PixGallery photographers to your team. Once they accept, they appear on your public page.">
              <TeamManager team={workspace.photographers} onChanged={reloadTeam} />
            </Panel>

            {/* Sticky save bar */}
            <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ink/10 bg-ivory/95 backdrop-blur">
              <Container className="flex flex-wrap items-center justify-between gap-4 py-3">
                <div role="status" aria-live="polite" className="text-sm">
                  {status ? (
                    <span className={status.kind === "ok" ? "text-[#3f6b4a]" : "text-[#a1392b]"}>{status.text}</span>
                  ) : dirty ? (
                    <span className="text-muted">You have unsaved changes.</span>
                  ) : (
                    <span className="text-muted">All changes saved.</span>
                  )}
                </div>
                <Button type="submit" disabled={saving || !dirty}>
                  {saving ? "Saving…" : "Save workspace"}
                </Button>
              </Container>
            </div>
          </form>
        </div>
      </Container>

      <DrivePhotoPicker
        open={coverOpen}
        onClose={() => setCoverOpen(false)}
        photos={coverPhotos}
        loadError={coverError}
        initialSelected={coverId ?? null}
        onSave={saveCover}
        eyebrow="Page background"
        title={
          <>
            Choose a <span className="serif-italic">cover</span>
          </>
        }
        saveLabel="Use as cover"
        emptyState={<p className="text-sm text-muted">Your Drive folder has no photos yet.</p>}
      />
    </main>
  );
}
