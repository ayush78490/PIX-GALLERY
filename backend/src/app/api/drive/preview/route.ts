import { resolveRequestUserId } from "@/lib/request-user";
import { DriveError, listDriveFolderImages, parseDriveFolderId } from "@/lib/google-drive";

/**
 * GET /api/drive/preview?folder=<link or id>
 *
 * Lets a signed-in photographer check a Drive folder (and pick a cover from it)
 * before it's attached to anything, e.g. while filling in the new-event form.
 * Sign-in is required so this can't be used anonymously against our Drive quota.
 */
export async function GET(request: Request) {
  const userId = await resolveRequestUserId(request);
  if (!userId) {
    return Response.json({ ok: false, message: "Sign in to preview a Drive folder." }, { status: 401 });
  }

  const folderId = parseDriveFolderId(new URL(request.url).searchParams.get("folder"));
  if (!folderId) {
    return Response.json({ ok: false, code: "invalid_folder", message: "That doesn't look like a Google Drive folder link." }, { status: 400 });
  }

  try {
    const listing = await listDriveFolderImages(folderId);
    return Response.json({ ok: true, data: listing });
  } catch (error) {
    const driveError = error instanceof DriveError ? error : new DriveError("upstream", "Failed to read Google Drive.");
    const message =
      driveError.code === "not_accessible"
        ? "We can't open that folder. In Google Drive choose Share → General access → \"Anyone with the link\" (Viewer)."
        : driveError.message;
    return Response.json({ ok: false, code: driveError.code, message }, { status: driveError.status });
  }
}
