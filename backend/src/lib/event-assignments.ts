import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { resolveRequestUserId } from "@/lib/request-user";
import { ORGANIZATION_ROLE, OrgInputError, ensureOrganization, text } from "@/lib/organizations";
import { DriveError, listDriveFolderImages, parseDriveFolderId } from "@/lib/google-drive";

export const ASSIGNMENT_ROLES = ["photographer", "assistant"] as const;
export type AssignmentRole = (typeof ASSIGNMENT_ROLES)[number];

/** Crew per event; keeps a single event page (and its library) a sane size. */
export const MAX_ASSIGNMENTS = 40;

const personSelect = {
  id: true,
  name: true,
  image: true,
  role: true,
  profile: { select: { displayName: true } },
} as const;

export const assignmentSelect = {
  id: true,
  eventId: true,
  userId: true,
  name: true,
  role: true,
  leadId: true,
  driveFolderId: true,
  driveLink: true,
  note: true,
  submittedAt: true,
  sortOrder: true,
  createdAt: true,
  user: { select: personSelect },
} as const;

type AssignmentPerson = {
  name: string | null;
  user: { name: string | null; profile: { displayName: string | null } | null } | null;
};

/** The name to show for a crew member: profile name, account name, or the typed name. */
export function crewName(assignment: AssignmentPerson) {
  return (
    assignment.user?.profile?.displayName?.trim() ||
    assignment.user?.name?.trim() ||
    assignment.name?.trim() ||
    "Crew member"
  );
}

/** Photographers first, then assistants; each in the order they were added. */
export const assignmentOrder = [{ role: "desc" as const }, { sortOrder: "asc" as const }, { createdAt: "asc" as const }];

/** Signed-in event company account, or an error response to return. */
export async function requirePlanner(request: Request) {
  const userId = await resolveRequestUserId(request);
  if (!userId) {
    return { error: Response.json({ ok: false, message: "Sign in to manage your events." }, { status: 401 }) };
  }
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, role: true } });
  if (!user || user.role !== ORGANIZATION_ROLE) {
    return { error: Response.json({ ok: false, message: "Only event company accounts can manage events here." }, { status: 403 }) };
  }
  const organization = await ensureOrganization(user.id, user.name, user.email);
  return { user, organization };
}

/** The event when the planner owns it; null otherwise (callers answer 404 either way). */
export function findPlannerEvent(eventId: string, ownerUserId: string) {
  return prisma.event.findFirst({ where: { id: eventId, ownerUserId }, select: { id: true, title: true, libraryCode: true } });
}

function parseDate(value: unknown, field: string): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string") throw new OrgInputError(`${field} must be a date.`);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new OrgInputError(`${field} isn't a valid date.`);
  return date;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validates the editable fields of a managed event. `creating` makes the title required. */
export function parseEventInput(body: Record<string, unknown>, creating: boolean) {
  const title = text(body.title, "Event name", 160);
  if (creating && !title) throw new OrgInputError("Event name is required.");
  if (!creating && title === null) throw new OrgInputError("Event name can't be empty.");

  const clientEmail = text(body.clientEmail, "Client email", 160);
  if (clientEmail && !EMAIL_PATTERN.test(clientEmail)) throw new OrgInputError("Client email doesn't look right.");

  const eventDate = parseDate(body.eventDate, "Start date");
  const endDate = parseDate(body.endDate, "End date");
  if (eventDate && endDate && endDate < eventDate) throw new OrgInputError("The event can't end before it starts.");

  const data = {
    title: title ?? undefined,
    description: text(body.description, "Notes", 4000),
    location: text(body.location, "Venue", 300),
    clientName: text(body.clientName, "Client name", 160),
    clientEmail,
    clientPhone: text(body.clientPhone, "Client phone", 40),
    eventDate,
    endDate,
  };
  // Drop absent fields so a partial update leaves them alone.
  return Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined)) as Partial<{
    title: string;
    description: string | null;
    location: string | null;
    clientName: string | null;
    clientEmail: string | null;
    clientPhone: string | null;
    eventDate: Date | null;
    endDate: Date | null;
  }>;
}

/** Unguessable code for /library/<code>. */
export function newLibraryCode() {
  return randomBytes(9).toString("base64url");
}

export class DeliveryError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

/**
 * Checks a pasted Drive folder link: it must be a folder, shared as
 * "Anyone with the link", and hold at least one image. Returns the folder id
 * and how many images it holds.
 */
export async function checkDriveLink(link: string) {
  const folderId = parseDriveFolderId(link);
  if (!folderId) {
    throw new DeliveryError("Paste the link to a Google Drive folder (it contains /folders/).");
  }
  try {
    const listing = await listDriveFolderImages(folderId, { fresh: true });
    if (listing.images.length === 0) {
      throw new DeliveryError("That folder has no photos yet. Upload them to Drive first, then paste the link.");
    }
    return { folderId, imageCount: listing.images.length, truncated: listing.truncated };
  } catch (error) {
    if (error instanceof DeliveryError) throw error;
    const driveError = error instanceof DriveError ? error : new DriveError("upstream", "Failed to read Google Drive.");
    if (driveError.code === "not_accessible") {
      throw new DeliveryError(
        "We can't open that folder. In Drive, choose Share → General access → \"Anyone with the link\", then try again.",
      );
    }
    throw new DeliveryError(driveError.message, driveError.status);
  }
}

/** Planner-facing shape of one managed event, with its crew. */
export async function loadPlannerEventDetail(eventId: string, ownerUserId: string) {
  return prisma.event.findFirst({
    where: { id: eventId, ownerUserId },
    select: {
      id: true,
      title: true,
      description: true,
      location: true,
      eventDate: true,
      endDate: true,
      clientName: true,
      clientEmail: true,
      clientPhone: true,
      libraryCode: true,
      createdAt: true,
      updatedAt: true,
      assignments: { select: assignmentSelect, orderBy: assignmentOrder },
    },
  });
}

export function inputError(error: unknown) {
  if (error instanceof OrgInputError || error instanceof DeliveryError) {
    return Response.json({ ok: false, message: error.message }, { status: error instanceof DeliveryError ? error.status : 400 });
  }
  return null;
}

/**
 * Saves (or, with an empty link, clears) a crew member's Drive delivery, and
 * tells the planner when photos arrive. Only the crew member, or the lead
 * photographer of an assistant, may call this: never the planner.
 */
export async function saveDelivery(assignmentId: string, body: Record<string, unknown>, actorUserId: string) {
  const link = text(body.driveLink, "Drive link", 600);
  const note = text(body.note, "Note", 1000);

  const data: { driveLink?: string | null; driveFolderId?: string | null; submittedAt?: Date | null; note?: string | null } = {};
  let imageCount: number | null = null;
  if (link !== undefined) {
    if (link) {
      const checked = await checkDriveLink(link);
      data.driveLink = link;
      data.driveFolderId = checked.folderId;
      data.submittedAt = new Date();
      imageCount = checked.imageCount;
    } else {
      data.driveLink = null;
      data.driveFolderId = null;
      data.submittedAt = null;
    }
  }
  if (note !== undefined) data.note = note;
  if (Object.keys(data).length === 0) throw new OrgInputError("Nothing to update.");

  const updated = await prisma.eventAssignment.update({
    where: { id: assignmentId },
    data,
    select: { ...assignmentSelect, event: { select: { id: true, title: true, ownerUserId: true } } },
  });

  const { event, ...assignment } = updated;
  if (data.driveFolderId && event.ownerUserId !== actorUserId) {
    const who = crewName(assignment);
    await prisma.notification
      .create({
        data: {
          userId: event.ownerUserId,
          type: "event_delivery",
          payload: JSON.stringify({
            eventId: event.id,
            assignmentId: assignment.id,
            eventTitle: event.title,
            crewName: who,
            imageCount,
            title: `${who} delivered ${imageCount} photo${imageCount === 1 ? "" : "s"} for ${event.title}`,
          }),
        },
      })
      .catch((error) => console.error("[event_delivery] notification failed", error));
  }

  return { assignment, imageCount };
}
