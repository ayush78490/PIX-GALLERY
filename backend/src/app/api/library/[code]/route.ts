import { prisma } from "@/lib/prisma";
import { assignmentOrder, crewName } from "@/lib/event-assignments";

/**
 * GET /api/library/:code
 *
 * The public photo library a planner shares with their client: the event's
 * basics and every crew member who has delivered a Drive folder. Photos are
 * read from those folders by /api/drive/folders/:folderId/photos.
 * Contact details (client's or crew's) are never included.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[A-Za-z0-9_-]{8,40}$/.test(code)) {
    return Response.json({ ok: false, message: "Library not found." }, { status: 404 });
  }

  const event = await prisma.event.findUnique({
    where: { libraryCode: code },
    select: {
      id: true,
      title: true,
      description: true,
      location: true,
      eventDate: true,
      endDate: true,
      clientName: true,
      owner: { select: { name: true, organization: { select: { id: true, orgName: true, logo: true } } } },
      assignments: {
        where: { driveFolderId: { not: null } },
        select: {
          id: true,
          role: true,
          name: true,
          driveFolderId: true,
          submittedAt: true,
          user: { select: { id: true, name: true, image: true, profile: { select: { displayName: true } } } },
        },
        orderBy: assignmentOrder,
      },
    },
  });
  if (!event) return Response.json({ ok: false, message: "Library not found." }, { status: 404 });

  const { owner, assignments, ...rest } = event;
  return Response.json({
    ok: true,
    data: {
      ...rest,
      organization: {
        id: owner.organization?.id ?? null,
        name: owner.organization?.orgName?.trim() || owner.name?.trim() || "Event planner",
        logo: owner.organization?.logo ?? null,
      },
      contributors: assignments.map((a) => ({
        id: a.id,
        role: a.role,
        name: crewName(a),
        userId: a.user?.id ?? null,
        image: a.user?.image ?? null,
        driveFolderId: a.driveFolderId!,
        submittedAt: a.submittedAt,
      })),
    },
  });
}
