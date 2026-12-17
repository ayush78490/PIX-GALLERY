/**
 * Photographer packages (Basic / Advanced / Luxury) and custom-booking terms.
 * All prices are whole rupees (INR).
 */
import { backendUrl } from "@/lib/auth-client";

export const PLAN_TIERS = ["basic", "advanced", "luxury"] as const;
export type PlanTier = (typeof PLAN_TIERS)[number];

export const TIER_LABEL: Record<PlanTier, string> = { basic: "Basic", advanced: "Advanced", luxury: "Luxury" };

export type Deliverables = {
  coverageHours?: number | null;
  photos?: number | null;
  videos?: number | null;
  editedPhotos?: number | null;
  rawPhotos?: number | null;
  rawVideos?: number | null;
};

export type PhotographerPlan = Deliverables & {
  tier: PlanTier;
  enabled: boolean;
  priceInr?: number | null;
  description?: string | null;
  deliveryDays?: number | null;
  extras: string[];
};

export type PlansData = {
  plans: PhotographerPlan[];
  custom: { minPriceInr?: number | null; note?: string | null };
};

/** Every deliverable a plan or a custom request can specify, in display order. */
export const DELIVERABLE_FIELDS: { key: keyof Deliverables; label: string; unit: string; unitOne: string; hint?: string }[] = [
  { key: "coverageHours", label: "Coverage", unit: "hours of coverage", unitOne: "hour of coverage" },
  { key: "photos", label: "Photos", unit: "photos", unitOne: "photo", hint: "Total photos captured" },
  { key: "editedPhotos", label: "Edited photos", unit: "edited photos", unitOne: "edited photo" },
  { key: "rawPhotos", label: "Raw photos", unit: "raw photos", unitOne: "raw photo" },
  { key: "videos", label: "Videos", unit: "videos", unitOne: "video", hint: "Edited films / highlight reels" },
  { key: "rawVideos", label: "Raw videos", unit: "raw videos", unitOne: "raw video", hint: "Unedited footage clips" },
];

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

/** ₹1,50,000 — Indian digit grouping. */
export function formatInr(amount: number | null | undefined) {
  return typeof amount === "number" ? inr.format(amount) : "";
}

/** Parses "1,50,000", "₹ 80000" etc. into whole rupees; NaN when not a number. */
export function parseInr(value: string) {
  const digits = value.replace(/[^\d]/g, "");
  return digits ? Number(digits) : NaN;
}

/** Live-formats what the user types into a rupee field: "150000" → "1,50,000". */
export function groupInr(value: string) {
  const n = parseInr(value);
  return Number.isFinite(n) ? n.toLocaleString("en-IN") : "";
}

export function deliverableLines(values: Deliverables) {
  return DELIVERABLE_FIELDS.filter(({ key }) => typeof values[key] === "number" && values[key]! > 0).map(({ key, unit, unitOne }) => ({
    key,
    text: `${values[key]!.toLocaleString("en-IN")} ${values[key] === 1 ? unitOne : unit}`,
  }));
}

export async function fetchPlans(userId: string): Promise<PlansData | null> {
  try {
    const response = await fetch(`${backendUrl}/api/plans?userId=${encodeURIComponent(userId)}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { data?: PlansData };
    return payload.data ?? null;
  } catch {
    return null;
  }
}

/** "From ₹45,000" across a photographer's published plans. */
export function startingPrice(data: PlansData | null) {
  const prices = (data?.plans ?? []).map((p) => p.priceInr).filter((p): p is number => typeof p === "number" && p > 0);
  return prices.length ? Math.min(...prices) : null;
}
