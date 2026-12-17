import { prisma } from "@/lib/prisma";
import { resolveRequestUserId } from "@/lib/request-user";
import { TASK_LIMIT, parseDueDate } from "@/lib/tasks";

/** GET /api/tasks — the signed-in user's to-dos: open ones first (soonest due), then done. */
export async function GET(request: Request) {
  const userId = await resolveRequestUserId(request);
  if (!userId) {
    return Response.json({ ok: false, message: "Sign in to see your tasks." }, { status: 401 });
  }
  const tasks = await prisma.task.findMany({
    where: { userId },
    orderBy: [{ done: "asc" }, { dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
    take: TASK_LIMIT,
  });
  return Response.json({ ok: true, data: tasks });
}

/** POST /api/tasks   body: { title, dueDate?, eventId? } */
export async function POST(request: Request) {
  const userId = await resolveRequestUserId(request);
  if (!userId) {
    return Response.json({ ok: false, message: "Sign in to add tasks." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  if (!title) return Response.json({ ok: false, message: "Give the task a name." }, { status: 400 });
  if (title.length > 200) return Response.json({ ok: false, message: "Task name is too long (max 200 characters)." }, { status: 400 });

  let dueDate: Date | null | undefined;
  try {
    dueDate = parseDueDate(body?.dueDate);
  } catch (error) {
    return Response.json({ ok: false, message: (error as Error).message }, { status: 400 });
  }

  // Only link events the user owns.
  let eventId: string | null = null;
  if (typeof body?.eventId === "string" && body.eventId) {
    const event = await prisma.event.findFirst({ where: { id: body.eventId, ownerUserId: userId }, select: { id: true } });
    if (!event) return Response.json({ ok: false, message: "Event not found." }, { status: 404 });
    eventId = event.id;
  }

  const count = await prisma.task.count({ where: { userId } });
  if (count >= TASK_LIMIT) {
    return Response.json({ ok: false, message: "You've reached the task limit. Clear some finished tasks first." }, { status: 400 });
  }

  const task = await prisma.task.create({ data: { userId, title, dueDate: dueDate ?? null, eventId } });
  return Response.json({ ok: true, data: task }, { status: 201 });
}
