import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveRequestUserId } from "@/lib/request-user";

export async function GET() {
  const bookings = await prisma.booking.findMany({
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

    const booking = await prisma.$transaction(async (tx) => {
      const created = await tx.booking.create({
        data: {
          photographerUserId,
          clientUserId: clientUserId || null,
          eventId: eventId || null,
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
