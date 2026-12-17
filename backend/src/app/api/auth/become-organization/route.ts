import { prisma } from "@/lib/prisma";
import { resolveRequestUserId } from "@/lib/request-user";
import { ORGANIZATION_ROLE } from "@/lib/organizations";

/**
 * POST /api/auth/become-organization
 *
 * Turns the signed-in client account into an event company account and makes
 * sure it has a workspace to edit. Only acts on the caller's own account.
 * Photographers and admins keep their role: a photographer's public profile
 * and galleries belong to them, so they should register the company separately.
 */
export async function POST(request: Request) {
  const userId = await resolveRequestUserId(request);
  if (!userId) {
    return Response.json({ ok: false, message: "Sign in to set up an event company." }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, role: true },
  });
  if (!user) {
    return Response.json({ ok: false, message: "Account not found." }, { status: 404 });
  }

  if (user.role === ORGANIZATION_ROLE) {
    return Response.json({ ok: true, data: { role: user.role, changed: false } });
  }
  if (user.role === "photographer" || user.role === "admin") {
    return Response.json(
      {
        ok: false,
        message: "Photographer accounts can't be switched to an event company. Create a separate account with your company email.",
      },
      { status: 409 },
    );
  }

  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { role: ORGANIZATION_ROLE } }),
    prisma.organization.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id, orgName: user.name, contactEmail: user.email },
    }),
  ]);

  return Response.json({ ok: true, data: { role: ORGANIZATION_ROLE, changed: true } });
}
