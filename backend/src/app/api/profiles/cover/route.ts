import { prisma } from "@/lib/prisma";
import { resolveRequestUserId } from "@/lib/request-user";
import { DriveError, listDriveFolderImages } from "@/lib/google-drive";

/**
 * POST /api/profiles/cover   body: { fileId: string | null }
 *
 * Sets (or clears, with null) the signed-in photographer's profile background.
 * The photo must be one of the images in their own linked Drive portfolio.
 */
export async function POST(request: Request) {
  const userId = await resolveRequestUserId(request);
  if (!userId) {
    return Response.json({ ok: false, message: "Sign in to edit your profile." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { fileId?: unknown } | null;
  const fileId = body?.fileId ?? null;
  if (fileId !== null && (typeof fileId !== "string" || !/^[a-zA-Z0-9_-]{10,}$/.test(fileId))) {
    return Response.json({ ok: false, message: "Invalid photo." }, { status: 400 });
  }

  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { portfolioDriveFolderId: true },
  });

  if (fileId !== null) {
    if (!profile?.portfolioDriveFolderId) {
      return Response.json(
        { ok: false, message: "Link a Google Drive portfolio folder in your profile first." },
        { status: 400 },
      );
    }
    try {
      const listing = await listDriveFolderImages(profile.portfolioDriveFolderId);
      if (!listing.images.some((image) => image.id === fileId)) {
        return Response.json({ ok: false, message: "That photo isn't in your portfolio folder." }, { status: 400 });
      }
    } catch (error) {
      const driveError = error instanceof DriveError ? error : new DriveError("upstream", "Failed to read Google Drive.");
      return Response.json({ ok: false, code: driveError.code, message: driveError.message }, { status: driveError.status });
    }
  }

  const saved = await prisma.profile.upsert({
    where: { userId },
    update: { coverDriveFileId: fileId },
    create: { userId, coverDriveFileId: fileId },
    select: { coverDriveFileId: true },
  });

  return Response.json({ ok: true, data: saved });
}
