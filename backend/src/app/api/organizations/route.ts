import { prisma } from "@/lib/prisma";
import { ORGANIZATION_ROLE } from "@/lib/organizations";

/**
 * GET /api/organizations
 *
 * Public directory of event companies: enough for a card (name, tagline, city,
 * event types, cover/logo, starting price) plus counts of what they offer.
 */
export async function GET() {
  const organizations = await prisma.organization.findMany({
    where: { visibility: "public", user: { role: ORGANIZATION_ROLE } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      userId: true,
      orgName: true,
      tagline: true,
      city: true,
      address: true,
      logo: true,
      eventTypes: true,
      coverDriveFileId: true,
      portfolioDriveFolderId: true,
      user: { select: { name: true, image: true } },
      pricingPlans: { orderBy: { sortOrder: "asc" }, take: 1, select: { price: true, priceUnit: true } },
      _count: {
        select: {
          facilities: true,
          equipment: true,
          pricingPlans: true,
          photographers: { where: { status: "active" } },
        },
      },
    },
  });

  return Response.json({ ok: true, data: organizations });
}
