/**
 * Event companies ("organizations"): types and readers for their public pages.
 * Readers fail soft like the rest of lib/api so pages render if the backend is down.
 */
import { backendUrl } from "@/lib/auth-client";
import { driveImage } from "@/lib/images";

export type OrgFacility = { id?: string; name: string; description?: string | null };
export type OrgEquipment = { id?: string; name: string; category?: string | null; description?: string | null; quantity?: number | null };
export type OrgWorkflowStep = { id?: string; title: string; description?: string | null; duration?: string | null };
export type OrgPricingPlan = {
  id?: string;
  name: string;
  price?: string | null;
  priceUnit?: string | null;
  description?: string | null;
  features: string[];
  highlighted?: boolean;
};

export type OrgTeamMember = {
  id: string;
  roleTitle?: string | null;
  status: "active" | "invited" | "declined" | string;
  message?: string | null;
  createdAt?: string;
  photographer: {
    id: string;
    name?: string | null;
    image?: string | null;
    profile?: { displayName?: string | null; servicesOffered?: string | null; coverDriveFileId?: string | null } | null;
  };
};

export type ApiOrganization = {
  id: string;
  userId: string;
  orgName?: string | null;
  tagline?: string | null;
  description?: string | null;
  logo?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  website?: string | null;
  address?: string | null;
  city?: string | null;
  foundedYear?: number | null;
  eventTypes: string[];
  portfolioDriveFolderId?: string | null;
  coverDriveFileId?: string | null;
  visibility?: string;
  user?: { id?: string; name?: string | null; image?: string | null } | null;
  facilities: OrgFacility[];
  equipment: OrgEquipment[];
  workflowSteps: OrgWorkflowStep[];
  pricingPlans: OrgPricingPlan[];
  photographers: OrgTeamMember[];
};

export type ApiOrganizationSummary = {
  id: string;
  userId: string;
  orgName?: string | null;
  tagline?: string | null;
  city?: string | null;
  address?: string | null;
  logo?: string | null;
  eventTypes: string[];
  coverDriveFileId?: string | null;
  portfolioDriveFolderId?: string | null;
  user?: { name?: string | null; image?: string | null } | null;
  pricingPlans: { price?: string | null; priceUnit?: string | null }[];
  _count: { facilities: number; equipment: number; pricingPlans: number; photographers: number };
};

async function getJson<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${backendUrl}${path}`, { cache: "no-store", signal: AbortSignal.timeout(6000) });
    if (!response.ok) return null;
    const payload = (await response.json()) as { data?: T };
    return payload.data ?? null;
  } catch {
    return null;
  }
}

export const fetchOrganizations = async () => (await getJson<ApiOrganizationSummary[]>("/api/organizations")) ?? [];
export const fetchOrganization = (id: string) => getJson<ApiOrganization>(`/api/organizations/${encodeURIComponent(id)}`);

export function orgName(org: { orgName?: string | null; user?: { name?: string | null } | null }) {
  return org.orgName?.trim() || org.user?.name?.trim() || "Event company";
}

export function orgCover(org: { coverDriveFileId?: string | null }, width = 2400) {
  return org.coverDriveFileId ? driveImage(org.coverDriveFileId, width) : null;
}

export function memberName(member: OrgTeamMember) {
  return member.photographer.profile?.displayName?.trim() || member.photographer.name?.trim() || "Photographer";
}

export function externalUrl(url: string) {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

/** Groups instruments by category, keeping the order they were entered in. */
export function groupEquipment(items: OrgEquipment[]) {
  const groups = new Map<string, OrgEquipment[]>();
  for (const item of items) {
    const key = item.category?.trim() || "Equipment";
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return Array.from(groups, ([category, list]) => ({ category, items: list }));
}

export const EVENT_TYPE_SUGGESTIONS = [
  "Weddings",
  "Corporate",
  "Concerts",
  "Conferences",
  "Birthdays",
  "Festivals",
  "Product launches",
  "Fashion shows",
  "Private parties",
  "Sports",
];
