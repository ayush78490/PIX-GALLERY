import { prisma } from "@/lib/prisma";

/**
 * A photographer's three packages. Tiers are fixed; everything inside them is
 * the photographer's to set. All prices are whole rupees (INR).
 */
export const PLAN_TIERS = ["basic", "advanced", "luxury"] as const;
export type PlanTier = (typeof PLAN_TIERS)[number];

export const MAX_PRICE_INR = 100_000_000; // ₹10 crore: well past any real package.

export class PlanInputError extends Error {}

export function isPlanTier(value: unknown): value is PlanTier {
  return typeof value === "string" && (PLAN_TIERS as readonly string[]).includes(value);
}

/** Whole number in range, or null for empty. Accepts "1,50,000" style strings. */
export function count(value: unknown, field: string, max: number): number | null {
  if (value === undefined || value === null || value === "") return null;
  const n = typeof value === "number" ? value : Number(String(value).replace(/[,\s₹]/g, ""));
  if (!Number.isInteger(n) || n < 0 || n > max) {
    throw new PlanInputError(`${field} must be a whole number between 0 and ${max.toLocaleString("en-IN")}.`);
  }
  return n;
}

function optionalText(value: unknown, field: string, max: number): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") throw new PlanInputError(`${field} must be text.`);
  const trimmed = value.trim();
  if (trimmed.length > max) throw new PlanInputError(`${field} is too long (max ${max} characters).`);
  return trimmed || null;
}

/** The deliverable counts shared by plans and custom booking requests. */
export function parseDeliverables(item: Record<string, unknown>) {
  return {
    coverageHours: count(item.coverageHours, "Coverage hours", 240),
    photos: count(item.photos, "Photos", 100_000),
    videos: count(item.videos, "Videos", 1_000),
    editedPhotos: count(item.editedPhotos, "Edited photos", 100_000),
    rawPhotos: count(item.rawPhotos, "Raw photos", 100_000),
    rawVideos: count(item.rawVideos, "Raw videos", 1_000),
  };
}

export function parsePlan(raw: unknown) {
  if (!raw || typeof raw !== "object") throw new PlanInputError("Each plan must be an object.");
  const item = raw as Record<string, unknown>;
  if (!isPlanTier(item.tier)) throw new PlanInputError("Plan tier must be basic, advanced or luxury.");
  const label = item.tier.charAt(0).toUpperCase() + item.tier.slice(1);
  const enabled = item.enabled !== false;
  const priceInr = count(item.priceInr, `${label} price`, MAX_PRICE_INR);
  if (enabled && !priceInr) throw new PlanInputError(`Set a price for the ${label} plan, or switch it off.`);

  const extras = Array.isArray(item.extras)
    ? Array.from(new Set(item.extras.map((e) => (typeof e === "string" ? e.trim() : "")).filter(Boolean))).slice(0, 20)
    : [];
  if (extras.some((e) => e.length > 160)) throw new PlanInputError(`An extra in the ${label} plan is too long.`);

  return {
    tier: item.tier,
    enabled,
    priceInr,
    description: optionalText(item.description, `${label} description`, 2000),
    deliveryDays: count(item.deliveryDays, `${label} delivery days`, 365),
    extras,
    ...parseDeliverables(item),
  };
}

export const planSelect = {
  tier: true,
  enabled: true,
  priceInr: true,
  description: true,
  coverageHours: true,
  photos: true,
  videos: true,
  editedPhotos: true,
  rawPhotos: true,
  rawVideos: true,
  deliveryDays: true,
  extras: true,
} as const;

const tierOrder = (tier: string) => PLAN_TIERS.indexOf(tier as PlanTier);

/** Plans and custom-booking terms for a photographer. `onlyEnabled` for public views. */
export async function loadPlans(userId: string, onlyEnabled: boolean) {
  const [plans, profile] = await Promise.all([
    prisma.photographerPlan.findMany({ where: { userId, ...(onlyEnabled ? { enabled: true } : {}) }, select: planSelect }),
    prisma.profile.findUnique({ where: { userId }, select: { customMinPriceInr: true, customBookingNote: true } }),
  ]);
  return {
    plans: plans.sort((a, b) => tierOrder(a.tier) - tierOrder(b.tier)),
    custom: { minPriceInr: profile?.customMinPriceInr ?? null, note: profile?.customBookingNote ?? null },
  };
}

export function formatInr(amount: number) {
  return `₹${amount.toLocaleString("en-IN")}`;
}
