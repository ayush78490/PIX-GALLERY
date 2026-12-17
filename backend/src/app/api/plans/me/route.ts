import { prisma } from "@/lib/prisma";
import { resolveRequestUserId } from "@/lib/request-user";
import { MAX_PRICE_INR, PlanInputError, count, loadPlans, parsePlan } from "@/lib/plans";

async function requirePhotographer(request: Request) {
  const userId = await resolveRequestUserId(request);
  if (!userId) {
    return { error: Response.json({ ok: false, message: "Sign in to manage your plans." }, { status: 401 }) };
  }
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true } });
  if (!user || user.role !== "photographer") {
    return { error: Response.json({ ok: false, message: "Only photographer accounts have plans." }, { status: 403 }) };
  }
  return { userId: user.id };
}

/** GET /api/plans/me — all three tiers (including switched-off ones) and custom-booking terms. */
export async function GET(request: Request) {
  const result = await requirePhotographer(request);
  if ("error" in result) return result.error;
  return Response.json({ ok: true, data: await loadPlans(result.userId, false) });
}

/**
 * PUT /api/plans/me
 * body: { plans?: Plan[], customMinPriceInr?: number | null, customBookingNote?: string | null }
 *
 * Saves the tiers given (one row per tier) and the custom-booking terms.
 */
export async function PUT(request: Request) {
  const result = await requirePhotographer(request);
  if ("error" in result) return result.error;
  const { userId } = result;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") {
    return Response.json({ ok: false, message: "Invalid request." }, { status: 400 });
  }

  try {
    if (body.plans !== undefined && !Array.isArray(body.plans)) throw new PlanInputError("plans must be a list.");
    const plans = ((body.plans as unknown[] | undefined) ?? []).map(parsePlan);
    if (new Set(plans.map((p) => p.tier)).size !== plans.length) throw new PlanInputError("Each tier can only appear once.");

    // Each tier's price should be at least the one below it, so the tiers read as an upgrade path.
    const byTier = new Map(plans.filter((p) => p.enabled && p.priceInr).map((p) => [p.tier, p.priceInr!]));
    const basic = byTier.get("basic");
    const advanced = byTier.get("advanced");
    const luxury = byTier.get("luxury");
    if ((basic && advanced && advanced < basic) || (advanced && luxury && luxury < advanced) || (basic && luxury && luxury < basic)) {
      throw new PlanInputError("Prices should rise from Basic to Advanced to Luxury.");
    }

    const customMinPriceInr = body.customMinPriceInr === undefined ? undefined : count(body.customMinPriceInr, "Minimum custom budget", MAX_PRICE_INR);
    let customBookingNote: string | null | undefined;
    if (body.customBookingNote !== undefined) {
      if (body.customBookingNote !== null && typeof body.customBookingNote !== "string") throw new PlanInputError("Custom booking note must be text.");
      customBookingNote = (body.customBookingNote as string | null)?.trim() || null;
      if (customBookingNote && customBookingNote.length > 2000) throw new PlanInputError("Custom booking note is too long (max 2000 characters).");
    }

    await prisma.$transaction(async (tx) => {
      for (const { tier, ...data } of plans) {
        await tx.photographerPlan.upsert({
          where: { userId_tier: { userId, tier } },
          update: data,
          create: { userId, tier, ...data },
        });
      }
      if (customMinPriceInr !== undefined || customBookingNote !== undefined) {
        await tx.profile.upsert({
          where: { userId },
          update: { customMinPriceInr, customBookingNote },
          create: { userId, customMinPriceInr, customBookingNote },
        });
      }
    });

    return Response.json({ ok: true, data: await loadPlans(userId, false) });
  } catch (error) {
    if (error instanceof PlanInputError) {
      return Response.json({ ok: false, message: error.message }, { status: 400 });
    }
    console.error("Save plans error:", error);
    return Response.json({ ok: false, message: "Failed to save your plans." }, { status: 500 });
  }
}
