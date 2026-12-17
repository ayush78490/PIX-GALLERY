import { prisma } from "@/lib/prisma";
import { findPlannerEvent, newLibraryCode, requirePlanner } from "@/lib/event-assignments";

type Params = { params: Promise<{ eventId: string }> };

/**
 * POST /api/planner/events/:eventId/library   body: { enabled: boolean, regenerate?: boolean }
 *
 * Turns the event's public photo library (/library/<code>) on or off.
 * `regenerate` issues a new code, so the old link stops working.
 */
export async function POST(request: Request, { params }: Params) {
  const result = await requirePlanner(request);
  if ("error" in result) return result.error;
  const { eventId } = await params;
  const event = await findPlannerEvent(eventId, result.user.id);
  if (!event) return Response.json({ ok: false, message: "Event not found." }, { status: 404 });

  const body = (await request.json().catch(() => null)) as { enabled?: unknown; regenerate?: unknown } | null;
  if (typeof body?.enabled !== "boolean") {
    return Response.json({ ok: false, message: "Say whether the library is enabled." }, { status: 400 });
  }

  const libraryCode = body.enabled ? (body.regenerate === true || !event.libraryCode ? newLibraryCode() : event.libraryCode) : null;
  await prisma.event.update({ where: { id: eventId }, data: { libraryCode } });
  return Response.json({ ok: true, data: { libraryCode } });
}
