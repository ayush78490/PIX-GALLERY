import { prisma } from "@/lib/prisma";
import { resolveRequestUserId } from "@/lib/request-user";
import { DriveError, listDriveFolderImages } from "@/lib/google-drive";

/**
 * POST /api/events/:eventId/cover   body: { fileId: string | null }
 *
 * Sets (or clears, with null = automatic) the cover photo of an event gallery.
 * Only the event owner can do this, and the photo must be in the event's Drive folder.
 */
export async function POST(request: Request, { params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const userId = await resolveRequestUserId(request);
  if (!userId) {
    return Response.json({ ok: false, message: "Sign in to edit this event." }, { status: 401 });
  }

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { ownerUserId: true, driveFolderId: true },
  });
  if (!event) {
    return Response.json({ ok: false, message: "Event not found." }, { status: 404 });
  }
  if (event.ownerUserId !== userId) {
    return Response.json({ ok: false, message: "Only the photographer who owns this event can change its cover." }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as { fileId?: unknown } | null;
  const fileId = body?.fileId ?? null;
  if (fileId !== null && (typeof fileId !== "string" || !/^[a-zA-Z0-9_-]{10,}$/.test(fileId))) {
    return Response.json({ ok: false, message: "Invalid photo." }, { status: 400 });
  }

  if (fileId !== null) {
    if (!event.driveFolderId) {
      return Response.json({ ok: false, message: "Connect a Google Drive folder to this event first." }, { status: 400 });
    }
    try {
      const listing = await listDriveFolderImages(event.driveFolderId);
      if (!listing.images.some((image) => image.id === fileId)) {
        return Response.json({ ok: false, message: "That photo isn't in this event's Drive folder." }, { status: 400 });
      }
    } catch (error) {
      const driveError = error instanceof DriveError ? error : new DriveError("upstream", "Failed to read Google Drive.");
      return Response.json({ ok: false, code: driveError.code, message: driveError.message }, { status: driveError.status });
    }
  }

  const saved = await prisma.event.update({
    where: { id: eventId },
    data: { coverDriveFileId: fileId },
    select: { coverDriveFileId: true },
  });

  return Response.json({ ok: true, data: saved });
}
