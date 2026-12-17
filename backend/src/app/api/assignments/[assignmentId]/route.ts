import { prisma } from "@/lib/prisma";
import { resolveRequestUserId } from "@/lib/request-user";
import { inputError, saveDelivery } from "@/lib/event-assignments";

type Params = { params: Promise<{ assignmentId: string }> };

/**
 * PATCH /api/assignments/:assignmentId   body: { driveLink?, note? }
 *
 * A crew member pastes (or clears, with "") the public Google Drive folder
 * holding their photos. The photographer an assistant works under may do it
 * for the assistant. The folder is checked before it's saved, and the planner
 * is notified.
 */
export async function PATCH(request: Request, { params }: Params) {
  const userId = await resolveRequestUserId(request);
  if (!userId) return Response.json({ ok: false, message: "Sign in to deliver photos." }, { status: 401 });
  const { assignmentId } = await params;

  const assignment = await prisma.eventAssignment.findUnique({
    where: { id: assignmentId },
    select: { id: true, userId: true, lead: { select: { userId: true } } },
  });
  // Anyone else gets the same answer as for a missing assignment.
  if (!assignment || (assignment.userId !== userId && assignment.lead?.userId !== userId)) {
    return Response.json({ ok: false, message: "Assignment not found." }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ ok: false, message: "Send the Drive link as JSON." }, { status: 400 });

  try {
    const { assignment: saved, imageCount } = await saveDelivery(assignment.id, body, userId);
    return Response.json({ ok: true, data: saved, imageCount });
  } catch (error) {
    const response = inputError(error);
    if (response) return response;
    throw error;
  }
}
