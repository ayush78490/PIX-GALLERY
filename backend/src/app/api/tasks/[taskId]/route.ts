import { prisma } from "@/lib/prisma";
import { resolveRequestUserId } from "@/lib/request-user";
import { parseDueDate } from "@/lib/tasks";

type Params = { params: Promise<{ taskId: string }> };

/** PATCH /api/tasks/:taskId   body: { title?, dueDate?, done? } — owner only. */
export async function PATCH(request: Request, { params }: Params) {
  const { taskId } = await params;
  const userId = await resolveRequestUserId(request);
  if (!userId) return Response.json({ ok: false, message: "Sign in to edit tasks." }, { status: 401 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ ok: false, message: "Invalid request." }, { status: 400 });

  const data: { title?: string; dueDate?: Date | null; done?: boolean } = {};
  if (body.title !== undefined) {
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title || title.length > 200) return Response.json({ ok: false, message: "Task name must be 1–200 characters." }, { status: 400 });
    data.title = title;
  }
  if (body.done !== undefined) data.done = body.done === true;
  try {
    data.dueDate = parseDueDate(body.dueDate);
  } catch (error) {
    return Response.json({ ok: false, message: (error as Error).message }, { status: 400 });
  }

  const result = await prisma.task.updateMany({ where: { id: taskId, userId }, data });
  if (result.count === 0) return Response.json({ ok: false, message: "Task not found." }, { status: 404 });
  return Response.json({ ok: true, data: await prisma.task.findUnique({ where: { id: taskId } }) });
}

/** DELETE /api/tasks/:taskId — owner only. */
export async function DELETE(request: Request, { params }: Params) {
  const { taskId } = await params;
  const userId = await resolveRequestUserId(request);
  if (!userId) return Response.json({ ok: false, message: "Sign in to edit tasks." }, { status: 401 });

  const result = await prisma.task.deleteMany({ where: { id: taskId, userId } });
  if (result.count === 0) return Response.json({ ok: false, message: "Task not found." }, { status: 404 });
  return Response.json({ ok: true, data: { deleted: true } });
}
