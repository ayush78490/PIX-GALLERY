import { NextRequest } from "next/server";
import { signIn } from "@/lib/auth";

/**
 * GET /auth/google?callbackUrl=<frontend url>
 *
 * Starts the Google OAuth flow directly, so the frontend's "Continue with
 * Google" button can be a plain link. (Auth.js's own /api/auth/signin/google
 * requires a CSRF-protected POST, which is why a link previously landed on an
 * intermediate sign-in page.) Starting sign-in from a GET is fine here: it only
 * sends the user to Google, where they still have to approve.
 */
export async function GET(request: NextRequest) {
  const frontendUrl = process.env.FRONTEND_URL ?? "http://localhost:3000";
  const requested = request.nextUrl.searchParams.get("callbackUrl");

  // Only ever send the user back to our own frontend (no open redirects).
  let redirectTo = `${frontendUrl}/profile`;
  if (requested) {
    try {
      const target = new URL(requested, frontendUrl);
      if (target.origin === new URL(frontendUrl).origin) {
        redirectTo = target.toString();
      }
    } catch {
      // Malformed URL: keep the default.
    }
  }

  // Throws Next's redirect to Google's consent screen.
  await signIn("google", { redirectTo });
}
