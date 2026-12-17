import { prisma } from "@/lib/prisma";

/**
 * Event companies are users with role "organization". Their public page and
 * workspace live on the Organization row plus its facility, equipment,
 * workflow and pricing-plan rows.
 */
export const ORGANIZATION_ROLE = "organization";

/** Everything shown on an organization's public page. */
export const organizationInclude = {
  user: { select: { id: true, name: true, email: true, image: true, role: true } },
  facilities: { orderBy: { sortOrder: "asc" } },
  equipment: { orderBy: { sortOrder: "asc" } },
  workflowSteps: { orderBy: { sortOrder: "asc" } },
  pricingPlans: { orderBy: { sortOrder: "asc" } },
} as const;

/** Team members (and, for the owner, open invites) with enough profile to render a card. */
export function teamInclude(statuses: string[]) {
  return {
    photographers: {
      where: { status: { in: statuses } },
      orderBy: { createdAt: "asc" as const },
      select: {
        id: true,
        roleTitle: true,
        status: true,
        message: true,
        createdAt: true,
        photographer: {
          select: {
            id: true,
            name: true,
            image: true,
            profile: { select: { displayName: true, servicesOffered: true, coverDriveFileId: true } },
          },
        },
      },
    },
  };
}

/** Makes sure an organization account has its workspace row. */
export async function ensureOrganization(userId: string, name?: string | null, email?: string | null) {
  return prisma.organization.upsert({
    where: { userId },
    update: {},
    create: { userId, orgName: name ?? undefined, contactEmail: email ?? undefined },
  });
}

// ───────────────────────── Input validation ─────────────────────────

export class OrgInputError extends Error {}

const LIMITS = { short: 160, medium: 600, long: 4000, items: 40, features: 20 };

/** Trimmed string, null when empty, undefined when absent. Throws if not a string. */
export function text(value: unknown, field: string, max = LIMITS.short): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") throw new OrgInputError(`${field} must be text.`);
  const trimmed = value.trim();
  if (trimmed.length > max) throw new OrgInputError(`${field} is too long (max ${max} characters).`);
  return trimmed || null;
}

function requiredText(value: unknown, field: string, max = LIMITS.short): string {
  const result = text(value, field, max);
  if (!result) throw new OrgInputError(`${field} is required.`);
  return result;
}

function optionalInt(value: unknown, field: string, min: number, max: number): number | null {
  if (value === undefined || value === null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw new OrgInputError(`${field} must be a whole number between ${min} and ${max}.`);
  return n;
}

function list(value: unknown, field: string): unknown[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new OrgInputError(`${field} must be a list.`);
  if (value.length > LIMITS.items) throw new OrgInputError(`${field} can have at most ${LIMITS.items} entries.`);
  return value;
}

function record(item: unknown, field: string): Record<string, unknown> {
  if (!item || typeof item !== "object") throw new OrgInputError(`Each ${field} entry must be an object.`);
  return item as Record<string, unknown>;
}

export function parseStringList(value: unknown, field: string, maxItems = LIMITS.features, maxLength = LIMITS.short): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new OrgInputError(`${field} must be a list.`);
  const items = value
    .map((v) => (typeof v === "string" ? v.trim() : ""))
    .filter(Boolean)
    .slice(0, maxItems);
  if (items.some((v) => v.length > maxLength)) throw new OrgInputError(`An entry in ${field} is too long.`);
  return Array.from(new Set(items));
}

export function parseFacilities(value: unknown) {
  return list(value, "Facilities")?.map((raw, index) => {
    const item = record(raw, "facility");
    return {
      name: requiredText(item.name, "Facility name"),
      description: text(item.description, "Facility description", LIMITS.medium) ?? null,
      sortOrder: index,
    };
  });
}

export function parseEquipment(value: unknown) {
  return list(value, "Instruments")?.map((raw, index) => {
    const item = record(raw, "instrument");
    return {
      name: requiredText(item.name, "Instrument name"),
      category: text(item.category, "Instrument category") ?? null,
      description: text(item.description, "Instrument description", LIMITS.medium) ?? null,
      quantity: optionalInt(item.quantity, "Quantity", 1, 10000),
      sortOrder: index,
    };
  });
}

export function parseWorkflow(value: unknown) {
  return list(value, "Workflow")?.map((raw, index) => {
    const item = record(raw, "workflow step");
    return {
      title: requiredText(item.title, "Step title"),
      description: text(item.description, "Step description", LIMITS.medium) ?? null,
      duration: text(item.duration, "Step duration") ?? null,
      sortOrder: index,
    };
  });
}

export function parsePricingPlans(value: unknown) {
  return list(value, "Pricing plans")?.map((raw, index) => {
    const item = record(raw, "pricing plan");
    return {
      name: requiredText(item.name, "Plan name"),
      price: text(item.price, "Plan price", 60) ?? null,
      priceUnit: text(item.priceUnit, "Price unit", 60) ?? null,
      description: text(item.description, "Plan description", LIMITS.long) ?? null,
      features: parseStringList(item.features, "Plan features") ?? [],
      highlighted: item.highlighted === true,
      sortOrder: index,
    };
  });
}

export function parseFoundedYear(value: unknown) {
  if (value === undefined) return undefined;
  return optionalInt(value, "Founded year", 1800, new Date().getFullYear());
}

export const ORG_TEXT_LIMITS = LIMITS;
