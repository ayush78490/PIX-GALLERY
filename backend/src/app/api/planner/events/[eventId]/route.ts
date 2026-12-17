import { prisma } from "@/lib/prisma";
import { findPlannerEvent, inputError, loadPlannerEventDetail, parseEventInput, requirePlanner } from "@/lib/event-assignments";

type Params = { params: Promise<{ eventId: string }> };

const notFound = () => Response.json({ ok: false, message: "Event not found." }, { status: 404 });

/** GET /api/planner/events/:eventId: the event with its crew and their delivery links. */
export async function GET(request: Request, { params }: Params) {
  const result = await requirePlanner(request);
  if ("error" in result) return result.error;
  const { eventId } = await params;

  const event = await loadPlannerEventDetail(eventId, result.user.id);
  return event ? Response.json({ ok: true, data: event }) : notFound();
}

/** PATCH /api/planner/events/:eventId: updates any of the event's details. */
export async function PATCH(request: Request, { params }: Params) {
  const result = await requirePlanner(request);
  if ("error" in result) return result.error;
  const { eventId } = await params;
  if (!(await findPlannerEvent(eventId, result.user.id))) return notFound();

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ ok: false, message: "Send the event details as JSON." }, { status: 400 });

  try {
    const data = parseEventInput(body, false);
    // A new start date must still come before an end date saved earlier (and vice versa).
    if (data.eventDate !== undefined || data.endDate !== undefined) {
      const current = await prisma.event.findUnique({ where: { id: eventId }, select: { eventDate: true, endDate: true } });
      const start = data.eventDate !== undefined ? data.eventDate : current?.eventDate;
      const end = data.endDate !== undefined ? data.endDate : current?.endDate;
      if (start && end && end < start) {
        return Response.json({ ok: false, message: "The event can't end before it starts." }, { status: 400 });
      }
    }
    await prisma.event.update({ where: { id: eventId }, data });
    return Response.json({ ok: true, data: await loadPlannerEventDetail(eventId, result.user.id) });
  } catch (error) {
    const response = inputError(error);
    if (response) return response;
    throw error;
  }
}

/** DELETE /api/planner/events/:eventId: removes the event, its crew list and its library link. */
export async function DELETE(request: Request, { params }: Params) {
  const result = await requirePlanner(request);
  if ("error" in result) return result.error;
  const { eventId } = await params;

  const { count } = await prisma.event.deleteMany({ where: { id: eventId, ownerUserId: result.user.id } });
  return count ? Response.json({ ok: true }) : notFound();
}
