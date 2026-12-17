import { prisma } from "@/lib/prisma";
import { ORGANIZATION_ROLE, organizationInclude, teamInclude } from "@/lib/organizations";

/**
 * GET /api/organizations/:orgId
 *
 * An event company's public page: details, facilities, instruments, workflow,
 * pricing plans and its active photographer team. Accepts the organization id
 * or the owning user's id. Private workspaces are not served here.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;

  const organization = await prisma.organization.findFirst({
    where: {
      OR: [{ id: orgId }, { userId: orgId }],
      visibility: "public",
      user: { role: ORGANIZATION_ROLE },
    },
    include: { ...organizationInclude, ...teamInclude(["active"]) },
  });

  if (!organization) {
    return Response.json({ ok: false, message: "Organization not found" }, { status: 404 });
  }

  // Contact email of the account is private unless the company chose to publish one.
  const { user, ...rest } = organization;
  return Response.json({
    ok: true,
    data: { ...rest, user: { id: user.id, name: user.name, image: user.image } },
  });
}
