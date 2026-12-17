import { prisma } from "@/lib/prisma";
import { resolveRequestUserId } from "@/lib/request-user";
import { assignmentOrder, assignmentSelect } from "@/lib/event-assignments";

/**
 * GET /api/assignments
 *
 * Events a photographer has been put on by event planners, each with their own
 * delivery slot and the assistants working under them (whose links they may
 * paste too). Soonest event first.
 */
export async function GET(request: Request) {
  const userId = await resolveRequestUserId(request);
  if (!userId) return Response.json({ ok: false, message: "Sign in to see your assignments." }, { status: 401 });

  const assignments = await prisma.eventAssignment.findMany({
    where: { userId },
    select: {
      ...assignmentSelect,
      assistants: { select: assignmentSelect, orderBy: assignmentOrder },
      event: {
        select: {
          id: true,
          title: true,
          location: true,
          eventDate: true,
          endDate: true,
          clientName: true,
          owner: { select: { id: true, name: true, organization: { select: { id: true, orgName: true, logo: true } } } },
        },
      },
    },
    orderBy: [{ event: { eventDate: { sort: "asc", nulls: "last" } } }, { createdAt: "desc" }],
  });

  return Response.json({ ok: true, data: assignments });
}
