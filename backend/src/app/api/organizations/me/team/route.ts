import { prisma } from "@/lib/prisma";
import { resolveRequestUserId } from "@/lib/request-user";
import { ORGANIZATION_ROLE, OrgInputError, ensureOrganization, text } from "@/lib/organizations";

async function requireOrganization(request: Request) {
  const userId = await resolveRequestUserId(request);
  if (!userId) {
    return { error: Response.json({ ok: false, message: "Sign in to manage your team." }, { status: 401 }) };
  }
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, role: true } });
  if (!user || user.role !== ORGANIZATION_ROLE) {
    return {
      error: Response.json({ ok: false, message: "Only event company accounts can hire photographers." }, { status: 403 }),
    };
  }
  const organization = await ensureOrganization(user.id, user.name, user.email);
  return { user, organization };
}

/**
 * POST /api/organizations/me/team   body: { photographerUserId, roleTitle?, message? }
 *
 * Invites a photographer to the company's team. The photographer gets a
 * notification and accepts or declines from their dashboard. Re-inviting
 * someone who declined sends a fresh invite.
 */
export async function POST(request: Request) {
  const result = await requireOrganization(request);
  if ("error" in result) return result.error;
  const { organization } = result;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const photographerUserId = typeof body?.photographerUserId === "string" ? body.photographerUserId : null;
  if (!photographerUserId) {
    return Response.json({ ok: false, message: "Choose a photographer to invite." }, { status: 400 });
  }

  let roleTitle: string | null | undefined;
  let message: string | null | undefined;
  try {
    roleTitle = text(body?.roleTitle, "Role", 80);
    message = text(body?.message, "Message", 1000);
  } catch (error) {
    if (error instanceof OrgInputError) return Response.json({ ok: false, message: error.message }, { status: 400 });
    throw error;
  }

  const photographer = await prisma.user.findUnique({
    where: { id: photographerUserId },
    select: { id: true, name: true, role: true },
  });
  if (!photographer || photographer.role !== "photographer") {
    return Response.json({ ok: false, message: "That photographer couldn't be found." }, { status: 404 });
  }

  const existing = await prisma.photographerOrganization.findUnique({
    where: { photographerUserId_organizationId: { photographerUserId, organizationId: organization.id } },
  });
  if (existing?.status === "active") {
    return Response.json({ ok: false, message: `${photographer.name ?? "This photographer"} is already on your team.` }, { status: 409 });
  }
  if (existing?.status === "invited") {
    return Response.json({ ok: false, message: "An invite is already waiting for this photographer." }, { status: 409 });
  }

  const companyName = organization.orgName ?? result.user.name ?? "An event company";
  const invite = await prisma.$transaction(async (tx) => {
    const saved = await tx.photographerOrganization.upsert({
      where: { photographerUserId_organizationId: { photographerUserId, organizationId: organization.id } },
      update: { status: "invited", roleTitle: roleTitle ?? null, message: message ?? null },
      create: {
        photographerUserId,
        organizationId: organization.id,
        status: "invited",
        roleTitle: roleTitle ?? null,
        message: message ?? null,
      },
    });
    await tx.notification.create({
      data: {
        userId: photographerUserId,
        type: "org_invite",
        payload: JSON.stringify({
          inviteId: saved.id,
          organizationId: organization.id,
          orgName: companyName,
          roleTitle: roleTitle ?? undefined,
          message: message ?? undefined,
        }),
      },
    });
    return saved;
  });

  return Response.json({ ok: true, data: invite }, { status: 201 });
}

/** DELETE /api/organizations/me/team?id=<membershipId> — removes a team member or cancels an invite. */
export async function DELETE(request: Request) {
  const result = await requireOrganization(request);
  if ("error" in result) return result.error;

  const id = new URL(request.url).searchParams.get("id");
  if (!id) {
    return Response.json({ ok: false, message: "Missing team member." }, { status: 400 });
  }

  const removed = await prisma.photographerOrganization.deleteMany({
    where: { id, organizationId: result.organization.id },
  });
  if (removed.count === 0) {
    return Response.json({ ok: false, message: "Team member not found." }, { status: 404 });
  }
  return Response.json({ ok: true, data: { removed: removed.count } });
}
