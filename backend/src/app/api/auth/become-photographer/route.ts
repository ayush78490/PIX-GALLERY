import { prisma } from "@/lib/prisma";
import { resolveRequestUserId } from "@/lib/request-user";

/**
 * POST /api/auth/become-photographer
 *
 * Upgrades the signed-in client account to a photographer account and makes
 * sure it has a profile to edit. Works for both email/password (Bearer token)
 * and Google (session cookie) sign-ins. Only ever acts on the caller's own
 * account, so it can't be used to change someone else's role.
 */
export async function POST(request: Request) {
  const userId = await resolveRequestUserId(request);
  if (!userId) {
    return Response.json({ ok: false, message: "Sign in to become a photographer." }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, role: true },
  });
  if (!user) {
    return Response.json({ ok: false, message: "Account not found." }, { status: 404 });
  }

  // Admins keep their role; photographers are already done.
  if (user.role === "admin" || user.role === "photographer") {
    return Response.json({ ok: true, data: { role: user.role, changed: false } });
  }
  // An event company's workspace belongs to the company; photographers sign up separately.
  if (user.role === "organization") {
    return Response.json(
      { ok: false, message: "Event company accounts can't become photographer accounts. Sign up separately as a photographer." },
      { status: 409 },
    );
  }

  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { role: "photographer" } }),
    prisma.profile.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id, displayName: user.name, contactEmail: user.email },
    }),
  ]);

  return Response.json({ ok: true, data: { role: "photographer", changed: true } });
}
