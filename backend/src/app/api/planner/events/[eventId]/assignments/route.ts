import { prisma } from "@/lib/prisma";
import { OrgInputError, text } from "@/lib/organizations";
import {
  ASSIGNMENT_ROLES,
  MAX_ASSIGNMENTS,
  assignmentSelect,
  crewName,
  findPlannerEvent,
  inputError,
  requirePlanner,
  type AssignmentRole,
} from "@/lib/event-assignments";

type Params = { params: Promise<{ eventId: string }> };

/**
 * POST /api/planner/events/:eventId/assignments
 * body: { role: "photographer" | "assistant", userId? | email? | name?, leadId? }
 *
 * Adds someone to the event's crew with an empty delivery link:
 *  - userId: a photographer account (e.g. picked from the planner's team),
 *  - email: a photographer account found by its email,
 *  - name: an assistant without an account. They must work under one of the
 *    event's photographers (leadId), who pastes their link for them.
 * Photographer accounts are notified and see the event in their studio.
 */
export async function POST(request: Request, { params }: Params) {
  const result = await requirePlanner(request);
  if ("error" in result) return result.error;
  const { eventId } = await params;
  const event = await findPlannerEvent(eventId, result.user.id);
  if (!event) return Response.json({ ok: false, message: "Event not found." }, { status: 404 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ ok: false, message: "Send the crew member as JSON." }, { status: 400 });

  try {
    const role = (body.role ?? "photographer") as AssignmentRole;
    if (!ASSIGNMENT_ROLES.includes(role)) throw new OrgInputError("Role must be photographer or assistant.");

    const count = await prisma.eventAssignment.count({ where: { eventId } });
    if (count >= MAX_ASSIGNMENTS) throw new OrgInputError(`An event can have at most ${MAX_ASSIGNMENTS} crew members.`);

    // Who: an account by id or email, or a plain name.
    let userId: string | null = null;
    let name: string | null = null;
    const email = text(body.email, "Email", 160)?.toLowerCase();
    const requestedUserId = typeof body.userId === "string" && body.userId ? body.userId : null;
    if (requestedUserId || email) {
      const account = await prisma.user.findFirst({
        where: requestedUserId ? { id: requestedUserId } : { email: { equals: email!, mode: "insensitive" } },
        select: { id: true, role: true },
      });
      if (!account || account.role !== "photographer") {
        throw new OrgInputError(
          email
            ? "No photographer account uses that email. Add them by name instead, or ask them to join PixGallery."
            : "That photographer couldn't be found.",
        );
      }
      userId = account.id;
      if (await prisma.eventAssignment.findFirst({ where: { eventId, userId }, select: { id: true } })) {
        return Response.json({ ok: false, message: "They're already on this event's crew." }, { status: 409 });
      }
    } else {
      name = text(body.name, "Name", 120) ?? null;
      if (!name) throw new OrgInputError("Choose a photographer, enter their email, or type a name.");
    }

    if (!userId && (role !== "assistant" || typeof body.leadId !== "string" || !body.leadId)) {
      throw new OrgInputError(
        "People without an account can only be added as an assistant under one of this event's photographers, who delivers their photos.",
      );
    }

    // Assistants may work under one of the event's photographers.
    let leadId: string | null = null;
    if (role === "assistant" && typeof body.leadId === "string" && body.leadId) {
      const lead = await prisma.eventAssignment.findFirst({
        where: { id: body.leadId, eventId, role: "photographer" },
        select: { id: true },
      });
      if (!lead) throw new OrgInputError("Choose one of this event's photographers as the lead.");
      leadId = lead.id;
    }

    const assignment = await prisma.eventAssignment.create({
      data: { eventId, userId, name, role, leadId, sortOrder: count },
      select: assignmentSelect,
    });

    if (userId) {
      const orgName = result.organization.orgName?.trim() || result.user.name?.trim() || "An event company";
      await prisma.notification
        .create({
          data: {
            userId,
            type: "event_assignment",
            payload: JSON.stringify({
              eventId,
              assignmentId: assignment.id,
              eventTitle: event.title,
              role,
              organizationName: orgName,
              title: `${orgName} added you to ${event.title} as ${role === "assistant" ? "an assistant" : "a photographer"}`,
            }),
          },
        })
        .catch((error) => console.error("[event_assignment] notification failed", error));
    }

    return Response.json({ ok: true, data: { ...assignment, displayName: crewName(assignment) } }, { status: 201 });
  } catch (error) {
    const response = inputError(error);
    if (response) return response;
    throw error;
  }
}
