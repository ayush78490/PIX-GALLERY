import { prisma } from "@/lib/prisma";
import { DriveError, listDriveFolderImages } from "@/lib/google-drive";

/**
 * GET /api/drive/folders/:folderId/photos
 *
 * Lists the images in a public Google Drive folder. Only folders that are
 * linked to a photographer portfolio, an event, a gallery or an event crew
 * member's delivery are served, so this
 * can't be used as an open proxy against our Drive API quota.
 *
 * `?fresh=1` skips the server cache (used right after a photographer saves a link).
 */
export async function GET(request: Request, { params }: { params: Promise<{ folderId: string }> }) {
  const { folderId } = await params;
  const fresh = new URL(request.url).searchParams.get("fresh") === "1";

  const [profile, event, gallery, delivery] = await Promise.all([
    prisma.profile.findFirst({
      where: { portfolioDriveFolderId: folderId, portfolioVisibility: { not: "private" } },
      select: { id: true },
    }),
    prisma.event.findFirst({ where: { driveFolderId: folderId }, select: { id: true } }),
    prisma.gallery.findFirst({ where: { driveFolderId: folderId }, select: { id: true } }),
    prisma.eventAssignment.findFirst({ where: { driveFolderId: folderId }, select: { id: true } }),
  ]);

  if (!profile && !event && !gallery && !delivery) {
    return Response.json({ ok: false, message: "Folder not found" }, { status: 404 });
  }

  try {
    const listing = await listDriveFolderImages(folderId, { fresh });
    return Response.json(
      { ok: true, data: listing },
      { headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" } },
    );
  } catch (error) {
    const driveError = error instanceof DriveError ? error : new DriveError("upstream", "Failed to read Google Drive.");
    return Response.json({ ok: false, code: driveError.code, message: driveError.message }, { status: driveError.status });
  }
}
