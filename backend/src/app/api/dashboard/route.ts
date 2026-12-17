import { prisma } from "@/lib/prisma";
import { resolveRequestUserId } from "@/lib/request-user";
import { ORGANIZATION_ROLE } from "@/lib/organizations";
import { PLAN_TIERS } from "@/lib/plans";

/**
 * GET /api/dashboard
 *
 * Everything the signed-in professional's home dashboard needs, in one call:
 *  - photographers get their studio: leads/bookings with client details,
 *    galleries, packages, profile setup progress;
 *  - event companies get their planner: events, photographer team, hiring
 *    (bookings they've sent), workspace setup progress.
 * Both get tasks and recent notifications. Metrics are computed in the browser
 * from these lists so the dashboard can filter by date range without refetching.
 */

const BOOKING_LIMIT = 500;

type Payload = Record<string, unknown>;

function parsePayload(value: string | null): Payload {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Payload) : {};
  } catch {
    return {};
  }
}

const str = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

async function commonData(userId: string) {
  const [notifications, unread, tasks, events] = await Promise.all([
    prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 8 }),
    prisma.notification.count({ where: { userId, readAt: null } }),
    prisma.task.findMany({
      where: { userId },
      orderBy: [{ done: "asc" }, { dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
      take: 100,
    }),
    prisma.event.findMany({
      where: { ownerUserId: userId },
      orderBy: [{ eventDate: { sort: "asc", nulls: "last" } }],
      select: {
        id: true,
        title: true,
        eventDate: true,
        location: true,
        visibility: true,
        driveFolderId: true,
        coverDriveFileId: true,
        createdAt: true,
        gallery: { select: { id: true, isPublic: true } },
      },
    }),
  ]);
  return { notifications, unreadCount: unread, tasks, events };
}

async function photographerData(userId: string) {
  const [profile, plans, received, requestNotes] = await Promise.all([
    prisma.profile.findUnique({
      where: { userId },
      select: {
        displayName: true,
        contactPhone: true,
        servicesOffered: true,
        portfolioDriveFolderId: true,
        coverDriveFileId: true,
        customMinPriceInr: true,
      },
    }),
    prisma.photographerPlan.findMany({ where: { userId }, select: { tier: true, enabled: true, priceInr: true } }),
    prisma.booking.findMany({
      where: { photographerUserId: userId },
      orderBy: { createdAt: "desc" },
      take: BOOKING_LIMIT,
      include: { client: { select: { id: true, name: true, email: true, image: true } }, event: { select: { id: true, title: true } } },
    }),
    // The enquiry form's details (contact, occasion, message) travel in the booking_request notification.
    prisma.notification.findMany({
      where: { userId, type: "booking_request" },
      orderBy: { createdAt: "desc" },
      take: BOOKING_LIMIT,
      select: { payload: true },
    }),
  ]);

  const details = new Map<string, Payload>();
  for (const note of requestNotes) {
    const payload = parsePayload(note.payload);
    if (typeof payload.bookingId === "string") details.set(payload.bookingId, payload);
  }

  const bookings = received.map((booking) => {
    const d = details.get(booking.id) ?? {};
    return {
      id: booking.id,
      status: booking.status,
      planTier: booking.planTier,
      priceInr: booking.priceInr,
      packageDetails: booking.packageDetails,
      scheduledStart: booking.scheduledStart,
      createdAt: booking.createdAt,
      updatedAt: booking.updatedAt,
      event: booking.event,
      client: {
        id: booking.client?.id ?? null,
        image: booking.client?.image ?? null,
        name: str(d.contactName) ?? booking.client?.name ?? null,
        email: str(d.contactEmail) ?? booking.client?.email ?? null,
        phone: str(d.contactPhone),
      },
      eventType: str(d.eventType),
      location: str(d.location),
      message: str(d.message),
      budget: str(d.budget),
      deliverables: str(d.deliverables),
    };
  });

  const enabledPlans = plans.filter((p) => p.enabled && p.priceInr);
  return {
    profile,
    plans: plans.sort((a, b) => PLAN_TIERS.indexOf(a.tier as never) - PLAN_TIERS.indexOf(b.tier as never)),
    bookings,
    setupFlags: {
      contactPhone: Boolean(profile?.contactPhone),
      services: Boolean(profile?.servicesOffered),
      portfolio: Boolean(profile?.portfolioDriveFolderId),
      cover: Boolean(profile?.coverDriveFileId),
      plans: enabledPlans.length > 0,
    },
  };
}

async function organizationData(userId: string) {
  const [organization, sent] = await Promise.all([
    prisma.organization.findUnique({
      where: { userId },
      select: {
        id: true,
        orgName: true,
        tagline: true,
        description: true,
        logo: true,
        city: true,
        contactEmail: true,
        coverDriveFileId: true,
        portfolioDriveFolderId: true,
        eventTypes: true,
        visibility: true,
        _count: { select: { facilities: true, equipment: true, workflowSteps: true, pricingPlans: true } },
        photographers: {
          orderBy: { updatedAt: "desc" },
          select: {
            id: true,
            status: true,
            roleTitle: true,
            updatedAt: true,
            photographer: { select: { id: true, name: true, image: true, profile: { select: { displayName: true, servicesOffered: true } } } },
          },
        },
      },
    }),
    prisma.booking.findMany({
      where: { clientUserId: userId },
      orderBy: { createdAt: "desc" },
      take: BOOKING_LIMIT,
      select: {
        id: true,
        status: true,
        planTier: true,
        priceInr: true,
        scheduledStart: true,
        createdAt: true,
        photographer: { select: { id: true, name: true, image: true } },
      },
    }),
  ]);

  return {
    organization,
    team: organization?.photographers ?? [],
    hires: sent,
    setupFlags: organization
      ? {
          logo: Boolean(organization.logo),
          about: Boolean(organization.description && organization.tagline),
          contact: Boolean(organization.contactEmail),
          portfolio: Boolean(organization.portfolioDriveFolderId),
          facilities: organization._count.facilities > 0,
          equipment: organization._count.equipment > 0,
          workflow: organization._count.workflowSteps > 0,
          pricing: organization._count.pricingPlans > 0,
          team: organization.photographers.some((m) => m.status === "active"),
        }
      : {},
  };
}

export async function GET(request: Request) {
  const userId = await resolveRequestUserId(request);
  if (!userId) {
    return Response.json({ ok: false, message: "Sign in to open your dashboard." }, { status: 401 });
  }
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, image: true, role: true } });
  if (!user) {
    return Response.json({ ok: false, message: "Account not found." }, { status: 404 });
  }

  if (user.role === "photographer") {
    const [common, studio] = await Promise.all([commonData(userId), photographerData(userId)]);
    return Response.json({ ok: true, data: { role: user.role, user, ...common, ...studio } });
  }
  if (user.role === ORGANIZATION_ROLE) {
    const [common, planner] = await Promise.all([commonData(userId), organizationData(userId)]);
    return Response.json({ ok: true, data: { role: user.role, user, ...common, ...planner } });
  }
  return Response.json(
    { ok: false, code: "not_professional", message: "Dashboards are for photographer and event company accounts." },
    { status: 403 },
  );
}
