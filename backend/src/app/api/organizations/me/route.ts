import { prisma } from "@/lib/prisma";
import { resolveRequestUserId } from "@/lib/request-user";
import { DriveError, listDriveFolderImages, parseDriveFolderId } from "@/lib/google-drive";
import {
  ORGANIZATION_ROLE,
  ORG_TEXT_LIMITS,
  OrgInputError,
  ensureOrganization,
  organizationInclude,
  parseEquipment,
  parseFacilities,
  parseFoundedYear,
  parsePricingPlans,
  parseStringList,
  parseWorkflow,
  teamInclude,
  text,
} from "@/lib/organizations";

/** Data-URL logos are resized in the browser; this keeps a bad client from filling the row. */
const MAX_LOGO_BYTES = Number(process.env.MAX_PROFILE_IMAGE_BYTES ?? 500000);

async function requireOrganizationUser(request: Request) {
  const userId = await resolveRequestUserId(request);
  if (!userId) {
    return { error: Response.json({ ok: false, message: "Sign in to manage your organization." }, { status: 401 }) };
  }
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, role: true } });
  if (!user) {
    return { error: Response.json({ ok: false, message: "Account not found." }, { status: 404 }) };
  }
  if (user.role !== ORGANIZATION_ROLE) {
    return {
      error: Response.json(
        { ok: false, code: "not_organization", message: "This account isn't an event company account." },
        { status: 403 },
      ),
    };
  }
  return { user };
}

async function loadWorkspace(userId: string) {
  return prisma.organization.findUnique({
    where: { userId },
    include: { ...organizationInclude, ...teamInclude(["active", "invited", "declined"]) },
  });
}

/** GET /api/organizations/me — the signed-in company's full workspace, including open invites. */
export async function GET(request: Request) {
  const result = await requireOrganizationUser(request);
  if ("error" in result) return result.error;

  await ensureOrganization(result.user.id, result.user.name, result.user.email);
  return Response.json({ ok: true, data: await loadWorkspace(result.user.id) });
}

/**
 * PUT /api/organizations/me — saves the workspace.
 *
 * Every field is optional: absent = unchanged. The four lists (facilities,
 * equipment, workflowSteps, pricingPlans) are replaced whole when present, in
 * the order given.
 */
export async function PUT(request: Request) {
  const result = await requireOrganizationUser(request);
  if ("error" in result) return result.error;
  const { user } = result;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") {
    return Response.json({ ok: false, message: "Invalid request." }, { status: 400 });
  }

  try {
    const orgName = text(body.orgName, "Company name");
    if (body.orgName !== undefined && !orgName) throw new OrgInputError("Company name is required.");

    const visibility = body.visibility === undefined ? undefined : body.visibility === "private" ? "private" : "public";

    const logo = body.logo === undefined ? undefined : body.logo === null || body.logo === "" ? null : body.logo;
    if (logo !== undefined && logo !== null) {
      if (typeof logo !== "string" || !/^data:image\/(png|jpe?g|webp);base64,/.test(logo)) {
        throw new OrgInputError("Logo must be a PNG, JPEG or WebP image.");
      }
      if (logo.length > MAX_LOGO_BYTES) throw new OrgInputError("Logo image is too large.");
    }

    const contactEmail = text(body.contactEmail, "Contact email");
    if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      throw new OrgInputError("Enter a valid contact email.");
    }

    const fields = {
      orgName,
      tagline: text(body.tagline, "Tagline"),
      description: text(body.description, "About", ORG_TEXT_LIMITS.long),
      contactEmail,
      contactPhone: text(body.contactPhone, "Contact phone", 40),
      website: text(body.website, "Website", 300),
      address: text(body.address, "Address", 300),
      city: text(body.city, "City"),
      foundedYear: parseFoundedYear(body.foundedYear),
      eventTypes: parseStringList(body.eventTypes, "Event types", 12, 60),
      visibility,
      logo: logo as string | null | undefined,
    };

    const facilities = parseFacilities(body.facilities);
    const equipment = parseEquipment(body.equipment);
    const workflowSteps = parseWorkflow(body.workflowSteps);
    const pricingPlans = parsePricingPlans(body.pricingPlans);

    const existing = await ensureOrganization(user.id, user.name, user.email);

    // Portfolio folder: undefined = unchanged, "" = remove, else must be a public folder with photos.
    let portfolioDriveFolderId: string | null | undefined;
    let portfolioImageIds: Set<string> | null = null;
    if (body.portfolioDriveLink !== undefined && body.portfolioDriveLink !== null) {
      if (typeof body.portfolioDriveLink !== "string") throw new OrgInputError("Invalid Google Drive link.");
      if (body.portfolioDriveLink.trim() === "") {
        portfolioDriveFolderId = null;
      } else {
        portfolioDriveFolderId = parseDriveFolderId(body.portfolioDriveLink);
        if (!portfolioDriveFolderId) throw new OrgInputError("That doesn't look like a Google Drive folder link.");
      }
    }

    const folderForCover = portfolioDriveFolderId === undefined ? existing.portfolioDriveFolderId : portfolioDriveFolderId;
    let coverDriveFileId: string | null | undefined =
      portfolioDriveFolderId !== undefined && portfolioDriveFolderId !== existing.portfolioDriveFolderId ? null : undefined;

    if (body.coverDriveFileId !== undefined) {
      const requested = body.coverDriveFileId;
      if (requested !== null && (typeof requested !== "string" || !/^[a-zA-Z0-9_-]{10,}$/.test(requested))) {
        throw new OrgInputError("Invalid cover photo.");
      }
      coverDriveFileId = requested as string | null;
    }

    const needsListing =
      (portfolioDriveFolderId && portfolioDriveFolderId !== existing.portfolioDriveFolderId) || (coverDriveFileId && folderForCover);
    if (coverDriveFileId && !folderForCover) {
      throw new OrgInputError("Link a Google Drive portfolio folder before choosing a cover photo.");
    }
    if (needsListing && folderForCover) {
      try {
        const listing = await listDriveFolderImages(folderForCover, { fresh: portfolioDriveFolderId === folderForCover });
        if (listing.images.length === 0) throw new OrgInputError("That Drive folder is public but has no images in it yet.");
        portfolioImageIds = new Set(listing.images.map((image) => image.id));
      } catch (error) {
        if (error instanceof OrgInputError) throw error;
        const driveError = error instanceof DriveError ? error : new DriveError("upstream", "Failed to read Google Drive.");
        const message =
          driveError.code === "not_accessible"
            ? "We can't open that folder. In Google Drive choose Share → General access → \"Anyone with the link\" (Viewer), then try again."
            : driveError.message;
        return Response.json({ ok: false, code: driveError.code, message }, { status: driveError.status });
      }
    }
    if (coverDriveFileId && portfolioImageIds && !portfolioImageIds.has(coverDriveFileId)) {
      throw new OrgInputError("That photo isn't in your portfolio folder.");
    }

    const organizationId = existing.id;
    await prisma.$transaction(async (tx) => {
      await tx.organization.update({
        where: { id: organizationId },
        data: { ...fields, portfolioDriveFolderId, coverDriveFileId },
      });
      if (facilities) {
        await tx.orgFacility.deleteMany({ where: { organizationId } });
        await tx.orgFacility.createMany({ data: facilities.map((item) => ({ ...item, organizationId })) });
      }
      if (equipment) {
        await tx.orgEquipment.deleteMany({ where: { organizationId } });
        await tx.orgEquipment.createMany({ data: equipment.map((item) => ({ ...item, organizationId })) });
      }
      if (workflowSteps) {
        await tx.orgWorkflowStep.deleteMany({ where: { organizationId } });
        await tx.orgWorkflowStep.createMany({ data: workflowSteps.map((item) => ({ ...item, organizationId })) });
      }
      if (pricingPlans) {
        await tx.orgPricingPlan.deleteMany({ where: { organizationId } });
        await tx.orgPricingPlan.createMany({ data: pricingPlans.map((item) => ({ ...item, organizationId })) });
      }
      // Keep the account name in step with the company name shown everywhere else.
      if (orgName) {
        await tx.user.update({ where: { id: user.id }, data: { name: orgName } });
      }
    });

    return Response.json({ ok: true, data: await loadWorkspace(user.id) });
  } catch (error) {
    if (error instanceof OrgInputError) {
      return Response.json({ ok: false, message: error.message }, { status: 400 });
    }
    console.error("Save organization error:", error);
    return Response.json({ ok: false, message: "Failed to save your organization." }, { status: 500 });
  }
}
