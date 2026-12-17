import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { listDriveFolderImages, parseDriveFolderId } from "@/lib/google-drive";

export async function GET() {
  const events = await prisma.event.findMany({
    include: {
      owner: { select: { id: true, name: true, email: true } },
      albums: { select: { id: true, title: true } },
      _count: { select: { albums: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return Response.json({ ok: true, data: events });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { title, description, eventDate, location, visibility, driveFolderId, ownerUserId, coverDriveFileId } = body;
    const folderId = parseDriveFolderId(driveFolderId);

    if (!title) {
      return Response.json({ ok: false, message: "Title is required" }, { status: 400 });
    }

    // A chosen cover must be one of the folder's images; anything else falls back to automatic.
    let coverId: string | null = null;
    if (folderId && typeof coverDriveFileId === "string" && coverDriveFileId) {
      try {
        const listing = await listDriveFolderImages(folderId);
        coverId = listing.images.some((image) => image.id === coverDriveFileId) ? coverDriveFileId : null;
      } catch {
        coverId = null;
      }
    }

    const event = await prisma.event.create({
      data: {
        title,
        description,
        eventDate: eventDate ? new Date(eventDate) : null,
        location,
        visibility: visibility || "private",
        driveFolderId: folderId,
        coverDriveFileId: coverId,
        ownerUserId: ownerUserId || "anonymous",
        shareCode: Math.random().toString(36).substring(2, 10),
      },
    });

    return Response.json({ ok: true, data: event }, { status: 201 });
  } catch (error) {
    console.error("Create event error:", error);
    return Response.json({ ok: false, message: "Failed to create event" }, { status: 500 });
  }
}