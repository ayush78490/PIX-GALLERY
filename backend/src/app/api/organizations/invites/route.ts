import { prisma } from "@/lib/prisma";
import { resolveRequestUserId } from "@/lib/request-user";

/**
 * GET   -> the signed-in photographer's team invites and memberships.
 * PATCH -> body { id, action: "accept" | "decline" | "leave" } answers an invite
 *          or leaves a team. The company is notified.
 */
export async function GET(request: Request) {
  const userId = await resolveRequestUserId(request);
  if (!userId) {
    return Response.json({ ok: true, data: [] });
  }

  const memberships = await prisma.photographerOrganization.findMany({
    where: { photographerUserId: userId, status: { in: ["invited", "active"] } },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      status: true,
      roleTitle: true,
      message: true,
      createdAt: true,
      organization: { select: { id: true, orgName: true, logo: true, city: true, tagline: true } },
    },
  });

  return Response.json({ ok: true, data: memberships });
}

const NEXT_STATUS = { accept: "active", decline: "declined", leave: "left" } as const;

export async function PATCH(request: Request) {
  const userId = await resolveRequestUserId(request);
  if (!userId) {
    return Response.json({ ok: false, message: "Sign in to answer invites." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { id?: unknown; action?: unknown } | null;
  const id = typeof body?.id === "string" ? body.id : null;
  const action = typeof body?.action === "string" && body.action in NEXT_STATUS ? (body.action as keyof typeof NEXT_STATUS) : null;
  if (!id || !action) {
    return Response.json({ ok: false, message: "Invalid request." }, { status: 400 });
  }

  const membership = await prisma.photographerOrganization.findFirst({
    where: { id, photographerUserId: userId },
    include: {
      organization: { select: { userId: true, orgName: true } },
      photographer: { select: { name: true } },
    },
  });
  if (!membership) {
    return Response.json({ ok: false, message: "Invite not found." }, { status: 404 });
  }

  const allowed = action === "leave" ? membership.status === "active" : membership.status === "invited";
  if (!allowed) {
    return Response.json(
      { ok: false, message: action === "leave" ? "You're not on this team." : "This invite has already been answered." },
      { status: 409 },
    );
  }

  const status = NEXT_STATUS[action];
  const photographerName = membership.photographer.name ?? "A photographer";
  const [updated] = await prisma.$transaction([
    // Leaving removes the row so the company can invite again later.
    action === "leave"
      ? prisma.photographerOrganization.delete({ where: { id } })
      : prisma.photographerOrganization.update({ where: { id }, data: { status } }),
    prisma.notification.create({
      data: {
        userId: membership.organization.userId,
        type: "org_invite_response",
        payload: JSON.stringify({
          title:
            action === "accept"
              ? `${photographerName} joined your team`
              : action === "decline"
                ? `${photographerName} declined your invite`
                : `${photographerName} left your team`,
          message: membership.roleTitle ? `Role: ${membership.roleTitle}` : undefined,
          photographerUserId: userId,
        }),
      },
    }),
  ]);

  return Response.json({ ok: true, data: { id: updated.id, status } });
}
