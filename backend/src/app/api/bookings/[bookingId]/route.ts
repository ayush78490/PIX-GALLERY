import { prisma } from "@/lib/prisma";
import { resolveRequestUserId } from "@/lib/request-user";

type Params = { params: Promise<{ bookingId: string }> };

/** Which status changes each side of a booking may make. */
const PHOTOGRAPHER_MOVES: Record<string, string[]> = {
  requested: ["confirmed", "declined"],
  confirmed: ["completed", "cancelled"],
};
const CLIENT_MOVES: Record<string, string[]> = {
  requested: ["cancelled"],
  confirmed: ["cancelled"],
};

const VERB: Record<string, string> = {
  confirmed: "confirmed",
  declined: "declined",
  completed: "marked as completed",
  cancelled: "cancelled",
};

/**
 * PATCH /api/bookings/:bookingId   body: { status }
 *
 * Moves a booking through the pipeline: the photographer confirms, declines or
 * completes it; either side can cancel. The other side is notified.
 */
export async function PATCH(request: Request, { params }: Params) {
  const { bookingId } = await params;
  const userId = await resolveRequestUserId(request);
  if (!userId) return Response.json({ ok: false, message: "Sign in to update bookings." }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { status?: unknown } | null;
  const status = typeof body?.status === "string" ? body.status : null;
  if (!status || !Object.hasOwn(VERB, status)) {
    return Response.json({ ok: false, message: "Status must be confirmed, declined, completed or cancelled." }, { status: 400 });
  }

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { photographer: { select: { name: true } }, client: { select: { name: true } } },
  });
  // Someone who isn't on the booking gets the same answer as for a missing one.
  if (!booking || (booking.photographerUserId !== userId && booking.clientUserId !== userId)) {
    return Response.json({ ok: false, message: "Booking not found." }, { status: 404 });
  }

  const isPhotographer = booking.photographerUserId === userId;
  const allowed = (isPhotographer ? PHOTOGRAPHER_MOVES : CLIENT_MOVES)[booking.status] ?? [];
  if (!allowed.includes(status)) {
    return Response.json(
      { ok: false, message: `A ${booking.status} booking can't be ${VERB[status] ?? status} from here.` },
      { status: 409 },
    );
  }

  const otherUserId = isPhotographer ? booking.clientUserId : booking.photographerUserId;
  const actorName = (isPhotographer ? booking.photographer.name : booking.client?.name) ?? (isPhotographer ? "The photographer" : "The client");

  const [updated] = await prisma.$transaction([
    prisma.booking.update({ where: { id: bookingId }, data: { status } }),
    ...(otherUserId
      ? [
          prisma.notification.create({
            data: {
              userId: otherUserId,
              type: "booking_update",
              payload: JSON.stringify({
                bookingId,
                status,
                title: `${actorName} ${VERB[status]} ${isPhotographer ? "your booking" : "their booking"}`,
                scheduledStart: booking.scheduledStart,
              }),
            },
          }),
        ]
      : []),
  ]);

  return Response.json({ ok: true, data: { id: updated.id, status: updated.status } });
}
