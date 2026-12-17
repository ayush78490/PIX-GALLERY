/**
 * Shapes returned by GET /api/dashboard, and the metric helpers both
 * professional dashboards use. Money is whole rupees (INR).
 */

export type DashTask = { id: string; title: string; dueDate?: string | null; done: boolean; eventId?: string | null; createdAt: string };

export type DashNotification = { id: string; type: string; payload?: string | null; readAt?: string | null; createdAt: string };

export type DashEvent = {
  id: string;
  title: string;
  eventDate?: string | null;
  location?: string | null;
  visibility?: string;
  driveFolderId?: string | null;
  coverDriveFileId?: string | null;
  createdAt: string;
  gallery?: { id: string; isPublic: boolean } | null;
};

export type BookingStatus = "requested" | "confirmed" | "completed" | "declined" | "cancelled";

export type StudioBooking = {
  id: string;
  status: BookingStatus | string;
  planTier?: string | null;
  priceInr?: number | null;
  scheduledStart?: string | null;
  createdAt: string;
  updatedAt: string;
  event?: { id: string; title: string } | null;
  client: { id?: string | null; image?: string | null; name?: string | null; email?: string | null; phone?: string | null };
  eventType?: string | null;
  location?: string | null;
  message?: string | null;
  budget?: string | null;
  deliverables?: string | null;
};

type Common = {
  user: { id: string; name?: string | null; email?: string | null; image?: string | null; role: string };
  notifications: DashNotification[];
  unreadCount: number;
  tasks: DashTask[];
  events: DashEvent[];
};

export type StudioData = Common & {
  role: "photographer";
  profile?: { displayName?: string | null; servicesOffered?: string | null; customMinPriceInr?: number | null } | null;
  plans: { tier: string; enabled: boolean; priceInr?: number | null }[];
  bookings: StudioBooking[];
  setupFlags: Record<"contactPhone" | "services" | "portfolio" | "cover" | "plans", boolean>;
};

export type PlannerTeamMember = {
  id: string;
  status: string;
  roleTitle?: string | null;
  updatedAt: string;
  photographer: { id: string; name?: string | null; image?: string | null; profile?: { displayName?: string | null; servicesOffered?: string | null } | null };
};

export type PlannerHire = {
  id: string;
  status: string;
  planTier?: string | null;
  priceInr?: number | null;
  scheduledStart?: string | null;
  createdAt: string;
  photographer: { id: string; name?: string | null; image?: string | null };
};

export type PlannerData = Common & {
  role: "organization";
  organization: {
    id: string;
    orgName?: string | null;
    tagline?: string | null;
    logo?: string | null;
    city?: string | null;
    visibility?: string;
    eventTypes: string[];
  } | null;
  team: PlannerTeamMember[];
  hires: PlannerHire[];
  setupFlags: Partial<Record<"logo" | "about" | "contact" | "portfolio" | "facilities" | "equipment" | "workflow" | "pricing" | "team", boolean>>;
};

// ───────────────────────── Dates & ranges ─────────────────────────

export const DAY = 24 * 60 * 60 * 1000;

export function startOfDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export type RangeKey = "30d" | "90d" | "year" | "all";
export const RANGES: { key: RangeKey; label: string }[] = [
  { key: "30d", label: "30 days" },
  { key: "90d", label: "90 days" },
  { key: "year", label: "This year" },
  { key: "all", label: "All time" },
];

/** Start of a reporting range; null for all time. */
export function rangeStart(key: RangeKey, now = new Date()): Date | null {
  if (key === "30d") return new Date(now.getTime() - 30 * DAY);
  if (key === "90d") return new Date(now.getTime() - 90 * DAY);
  if (key === "year") return new Date(now.getFullYear(), 0, 1);
  return null;
}

export function inRange(value: string | null | undefined, start: Date | null) {
  if (!start) return true;
  return Boolean(value) && new Date(value!).getTime() >= start.getTime();
}

/** Whole days from today to `value` (negative = past). */
export function daysUntil(value: string | Date, now = new Date()) {
  return Math.round((startOfDay(new Date(value)).getTime() - startOfDay(now).getTime()) / DAY);
}

export function relativeDay(value: string) {
  const days = daysUntil(value);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  if (days > 1 && days < 7) return `In ${days} days`;
  if (days < 0 && days > -7) return `${-days} days ago`;
  return new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: days > 300 || days < -300 ? "numeric" : undefined });
}

/** Last `count` calendar months ending with `offset` months from now (0 = this month). */
export function monthBuckets(count: number, offset = 0, now = new Date()) {
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (count - 1) + offset + i, 1);
    return {
      key: `${date.getFullYear()}-${date.getMonth()}`,
      label: date.toLocaleDateString("en-IN", { month: "short" }),
      fullLabel: date.toLocaleDateString("en-IN", { month: "long", year: "numeric" }),
      start: date,
    };
  });
}

export function monthKey(value: string | Date) {
  const d = new Date(value);
  return `${d.getFullYear()}-${d.getMonth()}`;
}

/** Compact rupees for tiles: ₹4.5L, ₹1.2Cr, ₹85K. */
export function compactInr(amount: number) {
  if (amount >= 1e7) return `₹${trim(amount / 1e7)}Cr`;
  if (amount >= 1e5) return `₹${trim(amount / 1e5)}L`;
  if (amount >= 1e3) return `₹${trim(amount / 1e3)}K`;
  return `₹${amount}`;
}

function trim(n: number) {
  return n >= 100 ? Math.round(n).toString() : n.toFixed(1).replace(/\.0$/, "");
}

export const BOOKED_STATUSES = new Set(["confirmed", "completed"]);

/** When a booking's money counts: the event date if known, otherwise when it was booked. */
export const bookingDate = (b: { scheduledStart?: string | null; createdAt: string }) => b.scheduledStart ?? b.createdAt;

export function greeting(now = new Date()) {
  const hour = now.getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

export function parsePayload(payload?: string | null): Record<string, string | undefined> {
  if (!payload) return {};
  try {
    const value = JSON.parse(payload) as unknown;
    return value && typeof value === "object" ? (value as Record<string, string | undefined>) : {};
  } catch {
    return {};
  }
}
