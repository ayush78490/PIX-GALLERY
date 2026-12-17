import { loadPlans } from "@/lib/plans";

/**
 * GET /api/plans?userId=<photographer user id>
 *
 * A photographer's published packages (switched-on tiers only, in Basic →
 * Advanced → Luxury order) and their custom-booking terms. Prices are INR.
 */
export async function GET(request: Request) {
  const userId = new URL(request.url).searchParams.get("userId");
  if (!userId) {
    return Response.json({ ok: false, message: "userId is required" }, { status: 400 });
  }
  return Response.json({ ok: true, data: await loadPlans(userId, true) });
}
