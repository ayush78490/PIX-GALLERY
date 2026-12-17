import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveRequestUserId } from "@/lib/request-user";
import { MAX_PRICE_INR, PlanInputError, count, formatInr, isPlanTier, parseDeliverables, planSelect } from "@/lib/plans";

/** [key, singular, plural] */
const DELIVERABLE_LABELS: [string, string, string][] = [
  ["coverageHours", "hour of coverage", "hours of coverage"],
  ["photos", "photo", "photos"],
  ["editedPhotos", "edited photo", "edited photos"],
  ["rawPhotos", "raw photo", "raw photos"],
  ["videos", "video", "videos"],
  ["rawVideos", "raw video", "raw videos"],
];

/** "8 hours of coverage · 400 photos · 1 video" for notifications. Zeros are left out. */
function describeDeliverables(values: Record<string, unknown>) {
  return DELIVERABLE_LABELS.filter(([key]) => typeof values[key] === "number" && (values[key] as number) > 0)
    .map(([key, one, many]) => {
      const n = values[key] as number;
      return `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;
    })
    .join(" · ");
}

/**
 * Resolves the package part of a booking request. A plan's price always comes
 * from the photographer's saved plan, never from the request body.
 */
async function resolvePackage(photographerUserId: string, input: unknown) {
  if (input === undefined || input === null) return null;
  if (typeof input !== "object") throw new PlanInputError("Invalid package.");
  const pkg = input as Record<string, unknown>;

  if (isPlanTier(pkg.tier)) {
    const plan = await prisma.photographerPlan.findFirst({
      where: { userId: photographerUserId, tier: pkg.tier, enabled: true },
      select: planSelect,
    });
    if (!plan?.priceInr) throw new PlanInputError("That package is no longer offered. Please choose another.");
    // Snapshot what was booked, so later edits to the plan don't change this booking.
    const snapshot: Partial<typeof plan> = { ...plan };
    delete snapshot.tier;
    delete snapshot.enabled;
    return { planTier: plan.tier, priceInr: plan.priceInr, packageDetails: snapshot, summary: describeDeliverables(snapshot) };
  }

  if (pkg.tier === "custom") {
    const priceInr = count(pkg.priceInr, "Your budget", MAX_PRICE_INR);
    if (!priceInr) throw new PlanInputError("Enter your budget in rupees.");
    const profile = await prisma.profile.findUnique({ where: { userId: photographerUserId }, select: { customMinPriceInr: true } });
    if (profile?.customMinPriceInr && priceInr < profile.customMinPriceInr) {
      throw new PlanInputError(`This photographer takes custom bookings from ${formatInr(profile.customMinPriceInr)}.`);
    }
    const deliverables = parseDeliverables(pkg);
    return { planTier: "custom", priceInr, packageDetails: deliverables, summary: describeDeliverables(deliverables) };
  }

  throw new PlanInputError("Choose a package.");
}

/**
 * GET /api/bookings — the signed-in user's bookings, as photographer or client.
 * Signed-out callers get an empty list: bookings carry client names and emails.
 */
export async function GET(request: NextRequest) {
  const userId = await resolveRequestUserId(request);
  if (!userId) {
    return Response.json({ ok: true, data: [] });
  }
  const bookings = await prisma.booking.findMany({
    where: { OR: [{ photographerUserId: userId }, { clientUserId: userId }] },
    include: {
      photographer: { select: { id: true, name: true, email: true } },
      client: { select: { id: true, name: true, email: true } },
      event: { select: { id: true, title: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return Response.json({ ok: true, data: bookings });
}

type BookingDetails = {
  eventType?: string;
  location?: string;
  budget?: string;
  message?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
};

function sanitizeDetails(input: unknown): BookingDetails | null {
  if (!input || typeof input !== "object") {
    return null;
  }

  const source = input as Record<string, unknown>;
  const keys: (keyof BookingDetails)[] = [
    "eventType",
    "location",
    "budget",
    "message",
    "contactName",
    "contactEmail",
    "contactPhone",
  ];

  const details: BookingDetails = {};
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string" && value.trim()) {
      details[key] = value.trim().slice(0, 2000);
    }
  }

  return Object.keys(details).length > 0 ? details : null;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { photographerUserId, eventId, scheduledStart, scheduledEnd } = body;
    // Trust the authenticated session, not the request body, for who the client is.
    const clientUserId = await resolveRequestUserId(request);
    const details = sanitizeDetails(body.details);

    if (!photographerUserId) {
      return Response.json({ ok: false, message: "Photographer is required" }, { status: 400 });
    }

    if (clientUserId && clientUserId === photographerUserId) {
      return Response.json({ ok: false, message: "You can't book yourself." }, { status: 403 });
    }

    if (details?.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.contactEmail)) {
      return Response.json({ ok: false, message: "A valid contact email is required" }, { status: 400 });
    }

    const photographer = await prisma.user.findUnique({
      where: { id: photographerUserId },
      select: { id: true, name: true },
    });

    if (!photographer) {
      return Response.json({ ok: false, message: "Photographer not found" }, { status: 404 });
    }

    let pkg: Awaited<ReturnType<typeof resolvePackage>>;
    try {
      pkg = await resolvePackage(photographerUserId, body.package);
    } catch (error) {
      if (error instanceof PlanInputError) {
        return Response.json({ ok: false, message: error.message }, { status: 400 });
      }
      throw error;
    }

    const booking = await prisma.$transaction(async (tx) => {
      const created = await tx.booking.create({
        data: {
          photographerUserId,
          clientUserId: clientUserId || null,
          eventId: eventId || null,
          planTier: pkg?.planTier ?? null,
          priceInr: pkg?.priceInr ?? null,
          packageDetails: pkg?.packageDetails ?? undefined,
          scheduledStart: scheduledStart ? new Date(scheduledStart) : null,
          scheduledEnd: scheduledEnd ? new Date(scheduledEnd) : null,
        },
      });

      // Booking details are delivered to the photographer as a notification,
      // so the inquiry content reaches them without a schema change.
      await tx.notification.create({
        data: {
          userId: photographerUserId,
          type: "booking_request",
          payload: JSON.stringify({
            bookingId: created.id,
            scheduledStart: created.scheduledStart,
            ...(details ?? {}),
            ...(pkg
              ? {
                  planTier: pkg.planTier,
                  price: formatInr(pkg.priceInr),
                  deliverables: pkg.summary || undefined,
                  // The package price replaces any free-text budget.
                  budget: undefined,
                }
              : {}),
          }),
        },
      });

      if (clientUserId && clientUserId !== photographerUserId) {
        await tx.notification.create({
          data: {
            userId: clientUserId,
            type: "booking_sent",
            payload: JSON.stringify({
              bookingId: created.id,
              photographerName: photographer.name,
              scheduledStart: created.scheduledStart,
              eventType: details?.eventType,
              ...(pkg ? { planTier: pkg.planTier, price: formatInr(pkg.priceInr) } : {}),
            }),
          },
        });
      }

      return created;
    });

    return Response.json({ ok: true, data: booking }, { status: 201 });
  } catch (error) {
    console.error("Create booking error:", error);
    return Response.json({ ok: false, message: "Failed to create booking" }, { status: 500 });
  }
}
