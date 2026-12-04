import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Newsletter sign-up. Subscriptions are stored in the existing Settings
 * key/value table (key: `newsletter:<email>`) to avoid a schema migration.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { email?: unknown };
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!email || !EMAIL_PATTERN.test(email) || email.length > 254) {
      return Response.json({ ok: false, message: "Please enter a valid email address." }, { status: 400 });
    }

    const key = `newsletter:${email}`;
    const existing = await prisma.settings.findUnique({ where: { key } });

    if (existing) {
      return Response.json({ ok: true, message: "You're already on the list." });
    }

    await prisma.settings.create({
      data: { key, value: JSON.stringify({ subscribedAt: new Date().toISOString() }) },
    });

    return Response.json({ ok: true, message: "You're subscribed. Welcome to PixGallery." }, { status: 201 });
  } catch (error) {
    console.error("Newsletter subscribe error:", error);
    return Response.json({ ok: false, message: "Subscription failed. Please try again." }, { status: 500 });
  }
}
