import { prisma } from "@/lib/prisma";
import { resolveRequestUserId } from "@/lib/request-user";

/**
 * GET  -> notifications for the signed-in user (empty list when signed out,
 *         matching the previous behaviour of this endpoint).
 * PATCH -> mark notifications as read. Body: { ids?: string[] } (omit for all).
 */
export async function GET(request: Request) {
  const userId = await resolveRequestUserId(request);

  if (!userId) {
    return Response.json({ ok: true, data: [] });
  }

  const notifications = await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return Response.json({ ok: true, data: notifications });
}

export async function PATCH(request: Request) {
  const userId = await resolveRequestUserId(request);

  if (!userId) {
    return Response.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as { ids?: string[] };
    const ids = Array.isArray(body.ids) ? body.ids.filter((id) => typeof id === "string") : null;

    const result = await prisma.notification.updateMany({
      where: { userId, readAt: null, ...(ids ? { id: { in: ids } } : {}) },
      data: { readAt: new Date() },
    });

    return Response.json({ ok: true, data: { updated: result.count } });
  } catch (error) {
    console.error("Mark notifications error:", error);
    return Response.json({ ok: false, message: "Failed to update notifications" }, { status: 500 });
  }
}
