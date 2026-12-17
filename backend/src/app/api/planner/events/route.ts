import { prisma } from "@/lib/prisma";
import { inputError, parseEventInput, requirePlanner } from "@/lib/event-assignments";

/**
 * GET /api/planner/events
 *
 * The planner's managed events, soonest first (undated ones last), with crew
 * and delivery counts for the list view.
 */
export async function GET(request: Request) {
  const result = await requirePlanner(request);
  if ("error" in result) return result.error;

  const events = await prisma.event.findMany({
    where: { ownerUserId: result.user.id },
    select: {
      id: true,
      title: true,
      location: true,
      eventDate: true,
      endDate: true,
      clientName: true,
      libraryCode: true,
      createdAt: true,
      assignments: { select: { role: true, driveFolderId: true } },
    },
    orderBy: [{ eventDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
  });

  return Response.json({
    ok: true,
    data: events.map(({ assignments, ...event }) => ({
      ...event,
      crew: assignments.length,
      photographers: assignments.filter((a) => a.role === "photographer").length,
      delivered: assignments.filter((a) => a.driveFolderId).length,
    })),
  });
}

/**
 * POST /api/planner/events
 * body: { title, description?, location?, eventDate?, endDate?, clientName?, clientEmail?, clientPhone? }
 *
 * Creates a managed event. It stays private: clients see photos only through
 * the photo library link, once the planner shares it.
 */
export async function POST(request: Request) {
  const result = await requirePlanner(request);
  if ("error" in result) return result.error;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ ok: false, message: "Send the event details as JSON." }, { status: 400 });

  try {
    const data = parseEventInput(body, true);
    const event = await prisma.event.create({
      data: { ...data, title: data.title!, ownerUserId: result.user.id, visibility: "private" },
      select: { id: true },
    });
    return Response.json({ ok: true, data: event }, { status: 201 });
  } catch (error) {
    const response = inputError(error);
    if (response) return response;
    throw error;
  }
}
