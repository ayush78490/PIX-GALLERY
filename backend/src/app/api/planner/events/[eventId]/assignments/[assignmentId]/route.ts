import { prisma } from "@/lib/prisma";
import { OrgInputError, text } from "@/lib/organizations";
import { assignmentSelect, findPlannerEvent, inputError, requirePlanner } from "@/lib/event-assignments";

type Params = { params: Promise<{ eventId: string; assignmentId: string }> };

async function loadOwned(request: Request, params: Params["params"]) {
  const result = await requirePlanner(request);
  if ("error" in result) return { error: result.error! };
  const { eventId, assignmentId } = await params;
  const event = await findPlannerEvent(eventId, result.user.id);
  const assignment = event
    ? await prisma.eventAssignment.findFirst({ where: { id: assignmentId, eventId }, select: { id: true, role: true, userId: true } })
    : null;
  if (!assignment) return { error: Response.json({ ok: false, message: "Crew member not found." }, { status: 404 }) };
  return { user: result.user, eventId, assignment };
}

/**
 * PATCH /api/planner/events/:eventId/assignments/:assignmentId
 * body: { name?, leadId? }
 *
 * The planner can rename an off-platform crew member or change an assistant's
 * lead. Delivery links are read-only here: only the photographer (or, for an
 * assistant, their lead photographer) pastes them, from their own studio.
 */
export async function PATCH(request: Request, { params }: Params) {
  const loaded = await loadOwned(request, params);
  if ("error" in loaded) return loaded.error;
  const { eventId, assignment } = loaded;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ ok: false, message: "Send the changes as JSON." }, { status: 400 });

  try {
    const changes: { name?: string; leadId?: string | null } = {};
    if (body.name !== undefined) {
      if (assignment.userId) throw new OrgInputError("Account holders' names come from their profile.");
      const name = text(body.name, "Name", 120);
      if (!name) throw new OrgInputError("Name can't be empty.");
      changes.name = name;
    }
    if (body.driveLink !== undefined || body.note !== undefined) {
      return Response.json(
        { ok: false, message: "Drive links are added by the photographers themselves, from their studio." },
        { status: 403 },
      );
    }
    if (body.leadId !== undefined) {
      if (assignment.role !== "assistant") throw new OrgInputError("Only assistants work under a lead photographer.");
      if (body.leadId === null || body.leadId === "") {
        // Someone without an account can only deliver through their lead.
        if (!assignment.userId) throw new OrgInputError("Assistants without an account need a lead photographer to deliver their photos.");
        changes.leadId = null;
      } else {
        const lead = await prisma.eventAssignment.findFirst({
          where: { id: String(body.leadId), eventId, role: "photographer" },
          select: { id: true },
        });
        if (!lead) throw new OrgInputError("Choose one of this event's photographers as the lead.");
        changes.leadId = lead.id;
      }
    }
    if (!Object.keys(changes).length) throw new OrgInputError("Nothing to update.");
    await prisma.eventAssignment.update({ where: { id: assignment.id }, data: changes });
    const saved = await prisma.eventAssignment.findUnique({ where: { id: assignment.id }, select: assignmentSelect });
    return Response.json({ ok: true, data: saved });
  } catch (error) {
    const response = inputError(error);
    if (response) return response;
    throw error;
  }
}

/** DELETE /api/planner/events/:eventId/assignments/:assignmentId: takes someone off the crew. */
export async function DELETE(request: Request, { params }: Params) {
  const loaded = await loadOwned(request, params);
  if ("error" in loaded) return loaded.error;
  await prisma.eventAssignment.delete({ where: { id: loaded.assignment.id } });
  return Response.json({ ok: true });
}
